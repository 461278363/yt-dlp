import asyncio
import json
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from core.postprocessor import build_postprocessors
from models.download import DownloadRequest, DownloadResponse, PostProcessorConfig, TaskStatus

router = APIRouter()


def _get_downloader():
    from core.downloader import queue, sse_clients, download_tasks
    return queue, sse_clients, download_tasks


@router.post('/download', response_model=DownloadResponse)
async def start_download(request: DownloadRequest):
    if not request.url.strip():
        raise HTTPException(status_code=400, detail='URL 不能为空')

    try:
        pps_config = PostProcessorConfig(
            audio_only=request.audio_only,
            audio_format=request.audio_format,
            output_format=request.output_format,
            subtitle_enabled=request.subtitle_enabled,
            subtitle_languages=request.subtitle_languages,
            thumbnail_enabled=request.thumbnail_enabled,
        )
        postprocessors = build_postprocessors(pps_config)

        q, _, _ = _get_downloader()
        task_id = await q.enqueue(
            url=request.url,
            format_spec=request.video_format_id,
            output_dir=request.output_dir,
            filename_template=request.filename_template,
            postprocessors=postprocessors,
            audio_only=request.audio_only,
            subtitle_enabled=request.subtitle_enabled,
            subtitle_languages=request.subtitle_languages,
        )
        return DownloadResponse(task_id=task_id, status='waiting')
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get('/progress/{task_id}')
async def stream_progress(task_id: str):
    _, clients, tasks = _get_downloader()
    task = tasks.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail='任务不存在')

    if task['status'] in {'completed', 'error', 'cancelled'}:
        return StreamingResponse(_single_event(_task_snapshot(task_id, task)), media_type='text/event-stream')

    q: asyncio.Queue = asyncio.Queue()
    clients.setdefault(task_id, []).append(q)

    async def event_generator():
        try:
            snapshot = _task_snapshot(task_id, task)
            if snapshot:
                yield f"data: {json.dumps(snapshot)}\n\n"

            while True:
                data = await q.get()
                yield f"data: {json.dumps(data)}\n\n"
                if data.get('type') in ('completed', 'error', 'cancelled'):
                    break
        except asyncio.CancelledError:
            pass
        finally:
            subscribers = clients.get(task_id)
            if subscribers and q in subscribers:
                subscribers.remove(q)

    return StreamingResponse(event_generator(), media_type='text/event-stream')


@router.get('/tasks')
async def list_tasks():
    q, _, _ = _get_downloader()
    tasks = q.list_tasks()
    return {'tasks': tasks}


@router.get('/tasks/{task_id}', response_model=TaskStatus)
async def get_task_status(task_id: str):
    q, _, _ = _get_downloader()
    task = q.get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail='任务不存在')
    return TaskStatus(**task)


@router.post('/cancel/{task_id}')
async def cancel_task(task_id: str):
    q, _, _ = _get_downloader()
    if q.cancel_task(task_id):
        return {'status': 'cancelled'}
    raise HTTPException(status_code=404, detail='任务不存在')


async def _single_event(payload: dict):
    yield f"data: {json.dumps(payload)}\n\n"


def _task_snapshot(task_id: str, task: dict) -> dict | None:
    status = task.get('status')
    if status == 'downloading':
        return {
            'type': 'progress',
            'task_id': task_id,
            'status': status,
            'progress': task.get('progress', 0),
            'speed': task.get('speed'),
            'eta': task.get('eta'),
            'filename': task.get('filename'),
            'downloaded_bytes': task.get('downloaded_bytes'),
            'total_bytes': task.get('total_bytes'),
        }

    if status in {'waiting', 'preparing', 'post_processing'}:
        return {
            'type': 'state',
            'task_id': task_id,
            'status': status,
            'filename': task.get('filename'),
        }

    if status == 'completed':
        return {
            'type': 'completed',
            'task_id': task_id,
            'status': status,
            'filename': task.get('filename'),
        }

    if status == 'cancelled':
        return {
            'type': 'cancelled',
            'task_id': task_id,
            'status': status,
        }

    if status == 'error':
        return {
            'type': 'error',
            'task_id': task_id,
            'status': status,
            'error': task.get('error') or '下载失败',
        }

    return None
