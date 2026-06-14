# Step 2：真实下载 + SSE 进度推送

> **优先级**: P0（核心流程第二步）
> **前置依赖**: Step 1（解析 API 就绪）
> **预期工时**: 1 天
> **目标**: 实现「选择格式 → 开始下载 → 实时进度 → 下载完成」的真实下载链路

---

## 一、任务清单

- [ ] 后端: 实现 `core/downloader.py`（下载管理器 + SSE 推送器）
- [ ] 后端: 实现 `api/download.py`（POST /api/download, SSE /api/progress, POST /api/cancel）
- [ ] 后端: 定义 `models/download.py` 请求/响应模型
- [ ] 后端: 注册路由到 `main.py`
- [ ] 前端: 扩充 `lib/api.ts`（下载相关 API + SSE 订阅）
- [ ] 前端: 重写 `components/DownloadConfig.tsx`（真实下载对接）
- [ ] 前端: 修改 `store/downloadStore.ts`（增加下载任务状态）

---

## 二、后端实现

### 2.1 `backend/core/downloader.py` — 下载管理器

```python
import asyncio
import json
import uuid
import os
from yt_dlp import YoutubeDL

# 内存中的下载任务表
download_tasks: dict[str, dict] = {}

# SSE 客户端连接表 {task_id: [Queue, ...]}
sse_clients: dict[str, list[asyncio.Queue]] = {}


class DownloadManager:
    @staticmethod
    async def start_download(url: str, format_spec: str, output_dir: str,
                             filename_template: str, audio_only: bool = False) -> str:
        task_id = str(uuid.uuid4())[:8]
        download_tasks[task_id] = {
            'id': task_id,
            'url': url,
            'status': 'preparing',
            'progress': 0.0,
            'speed': None,
            'eta': None,
            'filename': None,
            'error': None,
        }
        sse_clients[task_id] = []

        # 确保输出目录存在
        os.makedirs(output_dir, exist_ok=True)

        # 异步执行下载
        asyncio.create_task(
            DownloadManager._run_download(task_id, url, format_spec,
                                          output_dir, filename_template, audio_only)
        )
        return task_id

    @staticmethod
    async def _run_download(task_id, url, format_spec,
                            output_dir, filename_template, audio_only):
        def progress_hook(d):
            status = d.get('status')
            task = download_tasks.get(task_id)
            if not task:
                return

            if status == 'downloading':
                total = d.get('total_bytes') or d.get('total_bytes_estimate') or 0
                downloaded = d.get('downloaded_bytes', 0)
                progress = (downloaded / total * 100) if total > 0 else 0
                task.update({
                    'status': 'downloading',
                    'progress': round(progress, 1),
                    'speed': d.get('speed'),
                    'eta': d.get('eta'),
                    'filename': d.get('filename'),
                })
                DownloadManager._notify(task_id, {
                    'type': 'progress',
                    'task_id': task_id,
                    'progress': round(progress, 1),
                    'speed': d.get('speed'),
                    'eta': d.get('eta'),
                    'downloaded_bytes': downloaded,
                    'total_bytes': total,
                })
            elif status == 'finished':
                task.update({
                    'status': 'post_processing',
                    'progress': 100,
                    'filename': d.get('filename'),
                })
                DownloadManager._notify(task_id, {
                    'type': 'completed',
                    'task_id': task_id,
                    'task_id': task_id,
                    'filename': d.get('filename'),
                    'status': 'finished',
                })

        opts = {
            'quiet': True,
            'no_warnings': True,
            'format': format_spec,
            'outtmpl': f"{output_dir}/{filename_template}",
            'progress_hooks': [progress_hook],
        }

        try:
            loop = asyncio.get_event_loop()
            await loop.run_in_executor(None, lambda: _sync_download(url, opts))
            # 标记最终状态
            if download_tasks.get(task_id,download_tasks.get(task_id, {}).get('status') != 'error':
                download_tasks[task_id]['status'] = 'completed'
                DownloadManager._notify(task_id, {
                    'type': 'completed',
                    'task_id': task_id,
                    'status': 'completed',
                })
        except Exception as e:
            if task_id in download_tasks:
                download_tasks[task_id].update({'status': 'error', 'error': str(e)})
                DownloadManager._notify(task_id, {
                    'type': 'error', 'task_id': task_id, 'error': str(e)
                })

    @staticmethod
    def _notify(task_id: str, data: dict):
        for queue in sse_clients.get(task_id, []):
            queue.put_nowait(data)

    @staticmethod
    def cancel_task(task_id: str) -> bool:
        if task_id in download_tasks:
            download_tasks[task_id]['status'] = 'cancelled'
            DownloadManager._notify(task_id, {
                'type': 'cancelled', 'task_id': task_id
            })
            return True
        return False

    @staticmethod
    def get_task(task_id: str) -> dict | None:
        return download_tasks.get(task_id)


def _sync_download(url, opts):
    """同步执行下载（在 executor 中运行）"""
    with YoutubeDL(opts) as ydl:
        ydl.download([url])
```

### 2.2 `backend/models/download.py` — 下载数据模型

```python
from pydantic import BaseModel


class DownloadRequest(BaseModel):
    url: str
    video_format_id: str = 'bestvideo+bestaudio'
    output_dir: str = '~/Downloads/yt-dlp'
    filename_template: str = '%(title)s-%(id)s.%(ext)s'
    audio_only: bool = False
    subtitle_enabled: bool = False
    thumbnail_enabled: bool = False
    output_format: str = 'mp4'


class DownloadResponse(BaseModel):
    task_id: str
    status: str = 'preparing'


class TaskStatus(BaseModel):
    id: str
    url: str
    status: str
    progress: float = 0
    speed: float | None = None
    eta: float | None = None
    filename: str | None = None
    error: str | None = None
```

### 2.3 `backend/api/download.py` — 下载路由 + SSE

```python
import asyncio
import json
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from models.download import DownloadRequest, DownloadResponse, TaskStatus
from core.downloader import DownloadManager, sse_clients, download_tasks

router = APIRouter()


@router.post('/download', response_model=DownloadResponse)
async def start_download(request: DownloadRequest):
    """启动下载任务"""
    if not request.url.strip():
        raise HTTPException(status_code=400, detail='URL 不能为空')

    try:
        task_id = await DownloadManager.start_download(
            url=request.url,
            format_spec=request.video_format_id,
            output_dir=request.output_dir,
            filename_template=request.filename_template,
            audio_only=request.audio_only,
        )
        return DownloadResponse(task_id=task_id)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get('/progress/{task_id}')
async def stream_progress(task_id: str):
    """SSE 进度推送流"""
    if task_id not in sse_clients:
        raise HTTPException(status_code=404, detail='任务不存在')

    queue: asyncio.Queue = asyncio.Queue()
    sse_clients[task_id].append(queue)

    async def event_generator():
        try:
            while True:
                data = await queue.get()
                yield f"data: {json.dumps(data)}\n\n"
                if data.get('type') in ('completed', 'error', 'cancelled'):
                    break
        except asyncio.CancelledError:
            pass
        finally:
            if task_id in sse_clients:
                sse_clients[task_id].remove(queue)
                if not sse_clients[task_id]:
                    del sse_clients[task_id]

    return StreamingResponse(event_generator(), media_type='text/event-stream')


@router.get('/tasks/{task_id}', response_model=TaskStatus)
async def get_task_status(task_id: str):
    """查询任务状态"""
    task = DownloadManager.get_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail='任务不存在')
    return TaskStatus(**task)


@router.post('/cancel/{task_id}')
async def cancel_task(task_id: str):
    """取消下载任务"""
    if DownloadManager.cancel_task(task_id):
        return {'status': 'cancelled'}
    raise HTTPException(status_code=404, detail='任务不存在')
```

### 2.4 注册到 `main.py`

在 `backend/main.py` 添加：

```python
from api.download import router as download_router
app.include_router(download_router, prefix='/api/v1')
```

---

## 三、前端实现

### 3.1 扩充 `src/lib/api.ts` — 添加下载相关 API

```typescript
import type { ParseResponse } from './api'

// 在 api 对象中追加方法

export const api = {
  // 保留 Step 1 的 parseUrl...
  parseUrl,

  /** 启动下载 */
  async startDownload(params: {
    url: string
    video_format_id: string
    output_dir: string
    filename_template: string
    audio_only: boolean
  }) {
    const res = await fetch(`${API_BASE}/download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    return handleResponse(res) as Promise<{ task_id: string }>
  },

  /** 订阅下载进度（SSE） */
  subscribeProgress(taskId: string, callbacks: {
    onProgress: (data: ProgressData) => void
    onError: (error: string) => void
    onComplete: () => void
    onCancel: () => void
  }) {
    const es = new EventSource(`${API_BASE}/progress/${taskId}`)
    es.onmessage = (event) => {
      const data = JSON.parse(event.data)
      switch (data.type) {
        case 'progress':
          callbacks.onProgress(data)
          break
        case 'completed':
          callbacks.onComplete()
          es.close()
          break
        case 'error':
          callbacks.onError(data.error)
          es.close()
          break
        case 'cancelled':
          callbacks.onCancel()
          es.close()
          break
      }
    }
    es.onerror = () => {
      callbacks.onError('连接断开')
      es.close()
    }
    return () => es.close()
  },

  /** 取消下载 */
  async cancelDownload(taskId: string) {
    const res = await fetch(`${API_BASE}/cancel/${taskId}`, { method: 'POST' })
    return handleResponse(res)
  },
}

export interface ProgressData {
  type: 'progress'
  task_id: string
  progress: number
  speed: number | null
  eta: number | null
  downloaded_bytes?: number
  total_bytes?: number
}
```

### 3.2 重写 `src/components/DownloadConfig.tsx` — 真实下载

```typescript
import { useState, useEffect, useCallback } from 'react'
import { useDownloadStore } from '../store/downloadStore'
import { api, type ProgressData } from '../lib/api'
import { useNavigate } from 'react-router-dom'

export function DownloadConfig() {
  const { currentUrl, selectedVideo, selectedAudio, config, reset } = useDownloadStore()
  const navigate = useNavigate()

  const [downloadState, setDownloadState] = useState<'idle' | 'downloading' | 'completed'>('idle')
  const [progress, setProgress] = useState(0)
  const [speed, setSpeed] = useState<string | null>(null)
  const [eta, setEta] = useState<string | null>(null)
  const [taskId, setTaskId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // 拼接格式 ID
  const formatSpec = useCallback(() => {
    if (config.audioOnly && selectedAudio) return selectedAudio
    if (selectedVideo && selectedAudio) return `${selectedVideo}+${selectedAudio}`
    if (selectedVideo) return selectedVideo
    return 'best'
  })()

  // 启动下载
  const handleDownload = useCallback(async () => {
    setError(null)
    setDownloadState('downloading')
    try {
      const result = await api.startDownload({
        url: currentUrl,
        video_format_id: formatSpec,
        output_dir: config.outputDir || '~/Downloads/yt-dlp',
        filename_template: config.filenameTemplate || '%(title)s-%(id)s.%(ext)s',
        audio_only: config.audioOnly,
      })
      setTaskId(result.task_id)
    } catch (err) {
      setError(err instanceof Error ? err.message : '启动下载失败')
      setDownloadState('idle')
    }
  }, [currentUrl, formatSpec, config])

  // 订阅 SSE 进度
  useEffect(() => {
    if (!taskId) return

    const unsubscribe = api.subscribeProgress(taskId, {
      onProgress: (data: ProgressData) => {
        setProgress(data.progress)
        if (data.speed) {
          setSpeed(formatSpeed(data.speed))
        }
        if (data.eta) {
          setEta(formatEta(data.eta))
        }
      },
      onError: (msg) => {
        setError(msg)
        setDownloadState('idle')
      },
      onComplete: () => {
        setDownloadState('completed')
      },
      onCancel: () => {
        setDownloadState('idle')
      },
    })

    return unsubscribe
  }, [taskId])

  // 完成后跳回首页
  useEffect(() => {
    if (downloadState === 'completed') {
      const timer = setTimeout(() => {
        reset()
        navigate('/')
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [downloadState, reset, navigate])

  // 渲染取决于 downloadState
  // idle → 下载按钮
  // downloading → 进度条 + 速度 + ETA
  // completed → 完成弹窗

  return (
    <div className="card p-4 space-y-4">
      {/* ... UI 保持现有样式，替换逻辑 ... */}
    </div>
  )
}

function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec > 1_000_000) return `${(bytesPerSec / 1_000_000).toFixed(1)} MB/s`
  if (bytesPerSec > 1_000) return `${(bytesPerSec / 1_000).toFixed(0)} KB/s`
  return `${bytesPerSec.toFixed(0)} B/s`
}

function formatEta(seconds: number): string {
  if (seconds < 60) return `${Math.ceil(seconds)}s`
  return `${Math.ceil(seconds / 60)}m ${Math.ceil(seconds % 60)}s`
}
```

### 3.3 修改 `src/store/downloadStore.ts` — 增加下载任务状态

```typescript
interface DownloadStore {
  // ...保留现有字段

  // [新增] 下载任务状态
  downloadTaskId: string | null
  downloadProgress: number
  downloadSpeed: string | null
  downloadEta: string | null
  downloadState: 'idle' | 'downloading' | 'completed' | 'error'
  downloadError: string | null

  // [新增] 操作
  setDownloadState: (state: DownloadStore['downloadState']) => void
  setDownloadProgress: (data: { progress: number; speed: string | null; eta: string | null }) => void
  : void
  setDownloadError: (error: string | null) => void
}
```

---

## 四、验证清单

- [ ] `POST /api/v1/download` 返回 `{ "task_id": "..." }`
- [ ] SSE `/api/v1/progress/{task_id}` 推送进度数据
- [ ] 前端点击"开始下载"后进度条真实更新
- [ ] 下载完成后显示弹窗
- [ ] 取消下载功能正常工作
- [ ] 真实文件写入磁盘（检查 output_dir 目录）

## 五、改动文件汇总

| 文件 | 操作 |
|------|------|
| `backend/core/downloader.py` | 新增 |
| `backend/api/download.py` | 新增 |
| `backend/models/download.py` | 新增 |
| `backend/main.py` | 修改（注册路由） |
| `src/lib/api.ts` | 修改（新增下载 + SSE） |
| `src/components/DownloadConfig.tsx` | 重写 |
| `src/store/downloadStore.ts` | 修改（新增任务状态） |
| `src/types/index.ts` | 修改（新增类型） |