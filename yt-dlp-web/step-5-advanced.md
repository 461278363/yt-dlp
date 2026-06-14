# Step 5：多任务队列 + 后处理集成 + TypeScript 严格模式

> **优先级**: P2（基础补全）
> **前置依赖**: Step 2（下载功能）、Step 4（设置页面）
> **预期工时**: 1 天
> **目标**: 支持多任务并发下载、集成 FFmpeg 后处理、启用 TypeScript strict

---

## 一、任务清单

- [ ] 后端: 重构 `downloader.py` 添加下载队列（限制并发数）
- [ ] 后端: 实现后处理参数构建（输出格式转换/字幕/缩略图/音频提取）
- [ ] 后端: 下载 API 增加后处理参数
- [ ] 前端: Store 增加多任务管理
- [ ] 前端: 启用 TypeScript strict 修复类型错误
- [ ] 后端: 添加下载任务列表 API

---

## 二、多任务下载队列

### 2.1 重构 `backend/core/downloader.py` — 下载队列

```python
import asyncio
import uuid
from collections import defaultdict
from yt_dlp import YoutubeDL

# 全局状态
download_tasks: dict[str, dict] = {}
sse_clients: dict[str, list[asyncio.Queue]] = {}

class DownloadQueue:
    def __init__(self, max_concurrent: int = 3):
        self.max_concurrent = max_concurrent
        self._queue: asyncio.Queue = asyncio.Queue()
        self._active: set = set()
        self._workers: list = []

    async def start_worker(self):
        """启动后台工作者"""
        for _ in range(self.max_concurrent):
            worker = asyncio.create_task(self._worker_loop())
            self._workers.append(worker)

    async def _worker_loop(self):
        while True:
            task_id, url, format_spec, output_dir, filename_template, postprocessors = \
                await self._queue.get()
            self._active.add(task_id)
            try:
                await self._run_download(
                    task_id, url, format_spec, output_dir,
                    filename_template, postprocessors
                )
            finally:
                self._active.remove(task_id)

    async def enqueue(self, url: str, format_spec: str, output_dir: str,
                      filename_template: str, postprocessors: list = None) -> str:
        task_id = str(uuid.uuid4())[:8]
        download_tasks[task_id] = {
            'id': task_id,
            'url': url,
            'status': 'waiting',  # waiting / preparing / downloading / completed / error
            'progress': 0.0,
            'speed': None,
            'eta': None,
            'filename': None,
            'error': None,
        }
        sse_clients[task_id] = []
        await self._queue.put((task_id, url, format_spec, output_dir, filename_template, postprocessors))
        return task_id

    # _run_download 与 Step 2 相同，略...
    # 但需要增加 postprocessors 参数


# 全局单例
queue = DownloadQueue(max_concurrent=3)
```

### 2.2 `backend/api/download.py` — 增加任务列表端点

```python
@router.get('/tasks')
async def list_tasks():
    """获取所有下载任务状态"""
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
    # 按创建时间倒序
    return {'tasks': tasks}
```

启动队列工作者（在 `backend/main.py`）：

```python
from core.downloader import queue

@app.on_event('startup')
async def startup():
    await queue.start_worker()
```

---

## 三、后处理集成

### 3.1 `backend/core/postprocessor.py` — 构建后处理器

```python
from pydantic import BaseModel


class PostProcessorConfig(BaseModel):
    audio_only: bool = False
    audio_format: str = 'mp3'
    output_format: str = 'mp4'
    subtitle_enabled: bool = False
    subtitle_langs: list = []
    thumbnail_enabled: bool = False


def build_postprocessors(config: PostProcessorConfig) -> list:
    """将前端配置映射为 yt-dlp 后处理器列表"""
    pps = []

    if config.output_format and config.output_format != 'mp4':
        pps.append({
            'key': 'FFmpegVideoConvertor',
            'preferedformat': config.output_format,
        })

    if config.audio_only:
        pps.append({
            'key': 'FFmpegExtractAudio',
            'preferredcodec': config.audio_format,
        })

    if config.subtitle_enabled:
        pps.append({
            'key': 'FFmpegEmbedSubtitle',
        })
        pps}):
        pps.append
        pps)

    if config.thumbnail_enabled:
        pps.append({
            'key': 'EmbedThumbnail',
        })

    return pps
```

### 3.2 修改下载请求体

在 `backend/models/download.py` 中的 `DownloadRequest` 增加后处理字段：

```python
class DownloadRequest(BaseModel):
    url: str
    video_format_id: str = 'bestvideo+bestaudio'
    output_dir: str = '~/Downloads/yt-dlp'
    filename_template: str = '%(title)s-%(id)s.%(ext)s'
    # 后处理
    audio_only: bool = False
    audio_format: str = 'mp3'
    subtitle_enabled: bool = False
    subtitle_langs: str = ''
    thumbnail_enabled: bool = False
    output_format: str = 'mp4'
```

在 `api/download.py` 的 `start_download` 中构建后处理器并传入队列：

```python
from core.postprocessor import PostProcessorConfig, build_postprocessors

pps_config = PostProcessorConfig(
    audio_only=request.audio_only,
    audio_format=request.audio_format,
    output_format=request.output_format,
    subtitle_enabled=request.subtitle_enabled,
    thumbnail_enabled=request.thumbnail_enabled,
)
postprocessors = build_postprocessors(pps_config)

task_id = await queue.enqueue(
    url=request.url,
    format_spec=request.video_format_id,
    output_dir=request.output_dir,
    filename_template=request.filename_template,
    postprocessors=postprocessors,
)
```

### 3.3 前端 `DownloadConfig.tsx` 按 yt-dlp 选项修改

在 `DownloadConfig.tsx` 中，将后处理选项映射到 API 请求体的对应字段：

```typescript
const handleDownload = useCallback(async () => {
  const result = await api.startDownload({
    url: currentUrl,
    video_format_id: formatSpec,
    output_dir: config.outputDir || '~/Downloads/yt-dlp',
    filename_template: config.filenameTemplate || '%(title)s-%(id)s.%(ext)s',
    audio_only: config.audioOnly,
    audio_format: 'mp3',
    subtitle_enabled: config.subtitleEnabled,
    thumbnail_enabled: config.thumbnailEnabled,
    output_format: config.outputFormat,
  })
  // ...
}, [currentUrl, formatSpec, config])
```

---

## 四、TypeScript 严格模式

### 4.1 修改 `tsconfig.json`

```json
{
  "compilerOptions": {
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "exactOptionalPropertyTypes": false
  }
}
```

### 4.2 常见修复

开启 strict 后典型修复：

```typescript
// 1. 可能的 undefined 值
const name = obj.name ?? ''  // 添加默认值

// 2. 严格空检查
if (value != null) { ... }   // 显式空检查

// 3. 未使用的变量
// 删除或加 _ 前缀：_unusedVar

// 4. any 类型
// 替换为具体类型或 unknown
```

执行检查：

```bash
cd /Users/obaby/Desktop/yt-dlp/yt-dlp-web
npm run check
# 或
npx tsc --noEmit
```

---

## 五、前端多任务管理

### 5.1 Store 增加多任务状态

```typescript
interface DownloadStore {
  // ...保留现有单任务状态
  // [新增] 多任务
  taskList: TaskItem[]
}

interface TaskItem {
  id: string
  url: string
  title: string
  status: 'waiting' | 'preparing' | 'downloading' | 'completed' | 'error'
  progress: number
}
```

### 5.2 任务状态轮询

在 `DownloadConfig.tsx` 中下载完成后刷新任务列表：

```typescript
// 也可在 /download 页面显示所有活跃任务
// 实现简单的任务列表 UI
```

---

## 六、验证清单

- [ ] 同时启动 3 个下载，第 4 个自动排队
- [ ] 下载队列限制生效（不超 3 个并发）
- [ ] FFmpeg 后处理正常（可输出 MKV/WebM）
- [ ] 音频提取正常（只下载音频）
- [ ] 字幕/缩略图嵌入正常
- [ ] `npm run check` 无 TypeScript 错误
- [ ] 任务列表 API 返回所有任务状态
- [ ] 生产构建无错误 (`npm run build`)

## 七、改动文件汇总

| 文件 | 操作 |
|------|------|
| `backend/core/downloader.py` | 重写（队列管理） |
| `backend/core/postprocessor.py` | 新增 |
| `backend/models/download.py` | 修改（后处理字段） |
| `backend/api/download.py` | 修改（队列 + 后处理） |
| `backend/main.py` | 修改（startup worker） |
| `src/store/downloadStore.ts` | 修改（TaskItem） |
| `src/components/DownloadConfig.tsx` | 修改（后处理参数） |
| `src/lib/api.ts` | 修改（tasks API） |
| `tsconfig.json` | 修改（strict） |
| `src/**/*.ts` / `src/**/*.tsx` | 修改（strict 修复） |