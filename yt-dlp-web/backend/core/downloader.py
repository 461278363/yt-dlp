import asyncio
import os
import uuid
from typing import Any

from yt_dlp import YoutubeDL
from yt_dlp.utils import DownloadCancelled

from core.settings import load_app_config, load_cookies_option, load_proxy_option, normalize_output_path
from db.models import insert_record

download_tasks: dict[str, dict[str, Any]] = {}
sse_clients: dict[str, list[asyncio.Queue[dict[str, Any]]]] = {}


class DownloadQueue:
    def __init__(self):
        self.max_concurrent = 0
        self._queue: asyncio.Queue = asyncio.Queue()
        self._active: set[str] = set()
        self._workers: list[asyncio.Task] = []

    async def start_worker(self, max_concurrent: int):
        if self._workers:
            return
        self.max_concurrent = max(1, max_concurrent)
        for _ in range(self.max_concurrent):
            worker = asyncio.create_task(self._worker_loop())
            self._workers.append(worker)

    async def _worker_loop(self):
        while True:
            task_id: str | None = None
            try:
                task_id, url, format_spec, output_dir, filename_template, postprocessors, audio_only, subtitle_enabled, subtitle_languages = \
                    await self._queue.get()
                task = download_tasks.get(task_id)
                if not task or task.get('status') == 'cancelled':
                    continue

                self._active.add(task_id)
                self._set_state(task_id, 'preparing')
                await self._run_download(
                    task_id, url, format_spec, output_dir,
                    filename_template, postprocessors, audio_only,
                    subtitle_enabled, subtitle_languages,
                )
            finally:
                if task_id is not None:
                    self._active.discard(task_id)
                    self._queue.task_done()

    async def enqueue(self, url: str, format_spec: str, output_dir: str,
                      filename_template: str, postprocessors: list | None = None,
                      audio_only: bool = False, subtitle_enabled: bool = False,
                      subtitle_languages: list[str] | None = None) -> str:
        task_id = str(uuid.uuid4())[:8]
        normalized_output_dir = normalize_output_path(output_dir)
        download_tasks[task_id] = {
            'id': task_id,
            'url': url,
            'status': 'waiting',
            'progress': 0.0,
            'speed': None,
            'eta': None,
            'filename': None,
            'error': None,
            'duration': None,
            'thumbnail': None,
            'title': '',
            'downloaded_bytes': None,
            'total_bytes': None,
            'history_recorded': False,
        }
        sse_clients.setdefault(task_id, [])
        os.makedirs(normalized_output_dir, exist_ok=True)
        await self._queue.put((
            task_id,
            url,
            format_spec,
            normalized_output_dir,
            filename_template,
            postprocessors or [],
            audio_only,
            subtitle_enabled,
            subtitle_languages or [],
        ))
        return task_id

    async def _run_download(self, task_id, url, format_spec,
                            output_dir, filename_template, postprocessors, audio_only,
                            subtitle_enabled: bool = False, subtitle_languages: list[str] | None = None):
        task = download_tasks.get(task_id)
        if not task or task.get('status') == 'cancelled':
            return

        config = load_app_config()
        cookies = load_cookies_option(config)

        try:
            extract_opts = {
                'quiet': True,
                'no_warnings': True,
                'extract_flat': False,
                'skip_download': True,
            }
            if cookies:
                extract_opts['cookiesfrombrowser'] = cookies
            extract_opts.update(load_proxy_option(config))
            loop = asyncio.get_running_loop()
            info = await loop.run_in_executor(None, lambda: _sync_extract(url, extract_opts))
            task['title'] = info.get('title', '')
            task['thumbnail'] = info.get('thumbnail') or None
            task['duration'] = info.get('duration')

        except Exception as e:
            message = f'提取元数据失败: {str(e)}'
            task.update({'status': 'error', 'error': message})
            self._record_history(task_id, success=False, error_message=message)
            self._notify(task_id, {
                'type': 'error',
                'task_id': task_id,
                'status': 'error',
                'error': message,
            })
            return

        def progress_hook(d):
            self._raise_if_cancelled(task_id)
            status = d.get('status')
            t = download_tasks.get(task_id)
            if not t or t.get('status') == 'cancelled':
                return

            filename = d.get('filename')
            normalized_filename = normalize_output_path(filename) if filename else t.get('filename')

            if status == 'downloading':
                total = d.get('total_bytes') or d.get('total_bytes_estimate') or 0
                downloaded = d.get('downloaded_bytes', 0)

                if total > 0:
                    progress = (downloaded / total * 100)
                else:
                    fragment_count = d.get('fragment_count', 0)
                    fragment_index = d.get('fragment_index', 0)
                    progress = (fragment_index / fragment_count * 100) if fragment_count > 0 else 0

                progress = min(progress, 99.9)
                t.update({
                    'status': 'downloading',
                    'progress': round(progress, 1),
                    'speed': d.get('speed'),
                    'eta': d.get('eta'),
                    'filename': normalized_filename,
                    'downloaded_bytes': downloaded,
                    'total_bytes': total or t.get('total_bytes'),
                })
                self._notify(task_id, {
                    'type': 'progress',
                    'task_id': task_id,
                    'status': 'downloading',
                    'progress': round(progress, 1),
                    'speed': d.get('speed'),
                    'eta': d.get('eta'),
                    'filename': normalized_filename,
                    'downloaded_bytes': downloaded,
                    'total_bytes': total,
                })
            elif status == 'finished':
                t.update({
                    'status': 'post_processing',
                    'progress': 100,
                    'filename': normalized_filename,
                    'total_bytes': d.get('total_bytes') or d.get('total_bytes_estimate') or t.get('total_bytes'),
                })
                self._notify(task_id, {
                    'type': 'state',
                    'task_id': task_id,
                    'status': 'post_processing',
                    'filename': normalized_filename,
                })

        def postprocessor_hook(d):
            self._raise_if_cancelled(task_id)
            t = download_tasks.get(task_id)
            if not t or t.get('status') == 'cancelled':
                return

            status = d.get('status')
            if status == 'started':
                t['status'] = 'post_processing'
                self._notify(task_id, {
                    'type': 'state',
                    'task_id': task_id,
                    'status': 'post_processing',
                    'filename': t.get('filename'),
                })
            elif status == 'finished':
                self._raise_if_cancelled(task_id)

        fs = format_spec
        if not audio_only and '+' not in fs and ',' not in fs and not fs.startswith('best'):
            fs = f"{fs}+bestaudio/best"

        opts = {
            'quiet': True,
            'no_warnings': True,
            'format': fs,
            'outtmpl': os.path.join(output_dir, filename_template),
            'progress_hooks': [progress_hook],
            'postprocessor_hooks': [postprocessor_hook],
            'retries': 3,
            'fragment_retries': 3,
            'socket_timeout': 30,
        }

        if cookies:
            opts['cookiesfrombrowser'] = cookies
        opts.update(load_proxy_option(config))

        final_postprocessors = []
        for pp in (postprocessors or []):
            if pp.get('key') == 'FFmpegVideoConvertor':
                # 仅设置合并输出格式，不作为后处理器重复执行
                opts['merge_output_format'] = pp.get('preferedformat', 'mp4')
                continue
            final_postprocessors.append(pp)

        if final_postprocessors:
            opts['postprocessors'] = final_postprocessors

        selected_subtitle = self._select_subtitle_language(subtitle_languages)
        if subtitle_enabled and selected_subtitle:
            opts['writesubtitles'] = True
            opts['writeautomaticsub'] = True
            opts['subtitleslangs'] = [selected_subtitle]

        retry_without_subtitles = bool(subtitle_enabled and selected_subtitle)

        async def finalize_success():
            t = download_tasks.get(task_id)
            if not t or t.get('status') in {'error', 'cancelled'}:
                return

            t.update({
                'status': 'completed',
                'progress': 100,
                'speed': None,
                'eta': None,
            })
            self._record_history(task_id, success=True)
            self._notify(task_id, {
                'type': 'completed',
                'task_id': task_id,
                'status': 'completed',
                'filename': t.get('filename'),
            })

        try:
            if task.get('status') == 'cancelled':
                return

            loop = asyncio.get_running_loop()
            await loop.run_in_executor(None, lambda: _sync_download(url, opts))
            await finalize_success()
        except DownloadCancelled:
            return
        except Exception as e:
            message = str(e)
            if retry_without_subtitles and self._should_retry_without_subtitles(message):
                retry_opts = self._strip_subtitle_download(opts)
                try:
                    if task.get('status') == 'cancelled':
                        return

                    loop = asyncio.get_running_loop()
                    await loop.run_in_executor(None, lambda: _sync_download(url, retry_opts))
                    await finalize_success()
                    return
                except Exception as retry_error:
                    message = str(retry_error)

            t = download_tasks.get(task_id)
            if t and t.get('status') != 'cancelled':
                t.update({'status': 'error', 'error': message, 'speed': None, 'eta': None})
                self._record_history(task_id, success=False, error_message=message)
                self._notify(task_id, {
                    'type': 'error',
                    'task_id': task_id,
                    'status': 'error',
                    'error': message,
                })

    def _set_state(self, task_id: str, status: str):
        task = download_tasks.get(task_id)
        if not task:
            return
        task['status'] = status
        self._notify(task_id, {
            'type': 'state',
            'task_id': task_id,
            'status': status,
            'filename': task.get('filename'),
        })

    def _record_history(self, task_id: str, success: bool, error_message: str | None = None):
        task = download_tasks.get(task_id)
        if not task or task.get('history_recorded'):
            return

        task['history_recorded'] = True
        insert_record({
            'task_id': task_id,
            'url': task.get('url', ''),
            'title': task.get('title', ''),
            'file_path': task.get('filename') or '',
            'file_size': task.get('total_bytes') or task.get('downloaded_bytes'),
            'duration': task.get('duration'),
            'thumbnail': task.get('thumbnail'),
            'status': 'success' if success else 'failed',
            'error_message': error_message,
        })

    def _notify(self, task_id: str, data: dict[str, Any]):
        for queue in tuple(sse_clients.get(task_id, [])):
            queue.put_nowait(data)

    def _raise_if_cancelled(self, task_id: str):
        task = download_tasks.get(task_id)
        if task and task.get('status') == 'cancelled':
            raise DownloadCancelled()

    def _select_subtitle_language(self, subtitle_languages: list[str] | None) -> str | None:
        if not subtitle_languages:
            return None

        langs = [lang.strip() for lang in subtitle_languages if lang and lang.strip()]
        if not langs:
            return None

        english = []
        other = []
        chinese = []
        seen = set()
        for lang in langs:
            if lang not in seen:
                seen.add(lang)
                if self._looks_like_english(lang):
                    english.append(lang)
                elif self._looks_like_chinese(lang):
                    chinese.append(lang)
                else:
                    other.append(lang)

        for bucket in (english, other, chinese):
            if bucket:
                return bucket[0]
        return None

    def _strip_subtitle_download(self, opts: dict[str, Any]) -> dict[str, Any]:
        retry_opts = dict(opts)
        retry_opts.pop('writesubtitles', None)
        retry_opts.pop('writeautomaticsub', None)
        retry_opts.pop('subtitleslangs', None)
        return retry_opts

    def _should_retry_without_subtitles(self, message: str) -> bool:
        lowered = message.lower()
        return 'http error 429' in lowered or 'unable to download video subtitles' in lowered or 'subtitles' in lowered

    def _looks_like_english(self, lang: str) -> bool:
        normalized = lang.lower().replace('_', '-')
        return normalized.startswith('en') or normalized in {'eng', 'english'}

    def _looks_like_chinese(self, lang: str) -> bool:
        normalized = lang.lower().replace('_', '-')
        return normalized.startswith('zh') or normalized in {'chi', 'zho', 'chinese'}

    def cancel_task(self, task_id: str) -> bool:
        task = download_tasks.get(task_id)
        if task and task.get('status') not in {'completed', 'error', 'cancelled'}:
            task.update({'status': 'cancelled', 'speed': None, 'eta': None})
            self._notify(task_id, {
                'type': 'cancelled',
                'task_id': task_id,
                'status': 'cancelled',
            })
            return True
        return False

    def get_task(self, task_id: str) -> dict[str, Any] | None:
        return download_tasks.get(task_id)

    def list_tasks(self) -> list[dict[str, Any]]:
        tasks = []
        for task_id, task in download_tasks.items():
            tasks.append({
                'id': task_id,
                'url': task['url'],
                'status': task['status'],
                'progress': task['progress'],
                'speed': task.get('speed'),
                'eta': task.get('eta'),
                'filename': task.get('filename'),
                'error': task.get('error'),
            })
        return tasks


queue = DownloadQueue()


def _sync_extract(url, opts):
    with YoutubeDL(opts) as ydl:
        return ydl.extract_info(url, download=False)


def _sync_download(url, opts):
    with YoutubeDL(opts) as ydl:
        ydl.download([url])
