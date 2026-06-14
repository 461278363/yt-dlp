# yt-dlp Web 前后端对接规划文档

> 基于以下两份报告的深入分析：
> - [yt-dlp 后端调查报告](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-master/report.md)
> - [yt-dlp Web 前端调查报告](file:///Users/obaby/Desktop/yt-dlp/yt-dlp-web/report-web.md)

---

## 目录

1. [现状概览与对接策略](#1-现状概览与对接策略)
2. [整体架构设计](#2-整体架构设计)
3. [对接优先级矩阵](#3-对接优先级矩阵)
4. [第一阶段：MVP 核心流程](#4-第一阶段mvp-核心流程)
5. [第二阶段：功能完善](#5-第二阶段功能完善)
6. [第三阶段：高级功能](#6-第三阶段高级功能)
7. [API 接口规范](#7-api-接口规范)
8. [数据模型对照](#8-数据模型对照)
9. [后端实现要点](#9-后端实现要点)
10. [前端改动清单](#10-前端改动清单)
11. [错误处理与边界情况](#11-错误处理与边界情况)
12. [安全与性能考虑](#12-安全与性能考虑)
13. [开发路线图](#13-开发路线图)

---

## 1. 现状概览与对接策略

### 1.1 两侧能力现状

| 维度 | 前端 (yt-dlp-web) | 后端 (yt-dlp-master) |
|------|-------------------|---------------------|
| **完成度** | 原型阶段（Mock 数据） | 成熟产品（1838+ 提取器） |
| **交互** | 完整的 UI 流程 | CLI 控制台 |
| **数据类型** | VideoFormat, AudioFormat, DownloadConfig | info_dict (100+ 字段) |
| **下载管理** | 模拟进度条 | 真实下载 + progress_hooks |
| **后处理** | UI 中有配置项 | 20+ 后处理器可用 |
| **状态** | Zustand Store 管理 | 全局状态 + 插件系统 |

### 1.2 对接策略选择

推荐策略：**Python 后端服务器模式**（而非子进程调用 CLI）

- 通过 FastAPI 创建 Python Web 服务器
- 直接使用 `yt_dlp.YoutubeDL` 类作为 API 层
- 前端通过 HTTP/SSE 与后端通信
- 下载进度通过 WebSocket 或 SSE 推送

**为什么不使用子进程调用 CLI？**
- 解析 CLI 输出效率低下且不可靠
- 丢失 `progress_hooks` 等丰富的编程接口
- 并发管理困难
- 无法利用 yt-dlp 的 Python API 直接获取结构化数据

### 1.3 关键对接点

```
┌─────────────────────┐        HTTP/SSE        ┌──────────────────────────────┐
│   React Frontend    │ ◄────────────────────► │   FastAPI Backend Server    │
│   (yt-dlp-web)      │                         │   (Python, 封装 yt-dlp)    │
│                     │                         │                              │
│  UrlInput ─────┬────┤  POST /api/parse        │  YoutubeDL.extract_info()   │
│  FormatPanel   │    │  ← video info + formats │                              │
│  DownloadConfig│────┤  POST /api/download     │  YoutubeDL.download()       │
│  ProgressBar   │◄───┤  SSE /api/progress/:id  │  progress_hooks → SSE       │
│  HistoryList   │────┤  GET /api/history       │  历史记录数据库              │
└─────────────────────┘                         └──────────────────────────────┘
```

---

## 2. 整体架构设计

### 2.1 项目目录结构（新增 backend/ 目录）

```
yt-dlp-web/
├── frontend/                       # 现有前端代码
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── store/
│   │   ├── types/
│   │   ├── lib/
│   │   │   └── api.ts              # [新增] API 调用封装
│   │   └── ...
│   └── ...
├── backend/                        # [新增] Python 后端
│   ├── main.py                     # FastAPI 入口
│   ├── api/                        # API 路由
│   │   ├── __init__.py
│   │   ├── parse.py                # 解析/提取路由
│   │   ├── download.py             # 下载管理路由
│   │   ├── history.py              # 历史记录路由
│   │   └── config.py               # 配置路由
│   ├── core/                       # 核心逻辑
│   │   ├── __init__.py
│   │   ├── extractor.py            # yt-dlp 提取封装
│   │   ├── downloader.py           # 下载管理 + 进度推送
│   │   └── config.py               # 服务端默认配置
│   ├── models/                     # 数据模型 (Pydantic)
│   │   ├── __init__.py
│   │   ├── parse.py                # 提取请求/响应模型
│   │   └── download.py             # 下载请求/响应模型
│   ├── db/                         # 本地存储 (SQLite)
│   │   ├── __init__.py
│   │   ├── database.py             # 数据库初始化
│   │   └── models.py               # SQLAlchemy 模型
│   └── requirements.txt            # Python 依赖
└── integration-plan.md             # 本文件
```

### 2.2 技术选型

| 组件 | 技术 | 理由 |
|------|------|------|
| Web 框架 | FastAPI | 异步支持、自动 OpenAPI 文档、类型校验 |
| 进度推送 | SSE (Server-Sent Events) | 单向推送、浏览器原生支持、比 WebSocket 轻量 |
| 数据库 | SQLite + SQLAlchemy | 本地应用、零配置、无外部依赖 |
| 数据校验 | Pydantic | FastAPI 原生、类型安全、自动序列化 |
| 异步任务 | asyncio + BackgroundTasks | 下载不阻塞 API 响应 |
| 运行方式 | uvicorn | 异步 ASGI 服务器 |
| 前端 API 调用 | fetch API (原生) | 零额外依赖 |

---

## 3. 对接优先级矩阵

按 **用户价值 × 技术依赖** 两个维度划分优先级。

### 3.1 优先级总览

```
                 高用户价值
                     │
            ┌────────┼────────┐
            │  P0    │  P1    │
            │ 核心   │ 提升   │
            │ 流程   │ 体验   │
            │        │        │
  低依赖────┤────────┼────────┤──── 高依赖
            │  P2    │  P3    │
            │ 基础   │ 高级   │
            │ 补全   │ 功能   │
            │        │        │
            └────────┴────────┘
                 低用户价值
```

### 3.2 任务优先级矩阵

| 优先级 | 任务名称 | 价值 | 依赖 | 预估工时 | 改动范围 |
|--------|----------|------|------|----------|----------|
| **P0** | URL 解析对接 | 核心 | 低 | 2-3 天 | 后端: extractor.py + parse API; 前端: api.ts + Download.tsx |
| **P0** | 单任务下载对接 | 核心 | P0(P1-解析) | 2-3 天 | 后端: downloader.py + SSE; 前端: DownloadConfig.tsx |
| **P0** | 下载进度推送 | 核心 | P0-下载 | 1-2 天 | 后端: SSE 端点; 前端: progress 状态替换 |
| **P1** | 下载历史记录 | 提升体验 | P0 | 1 天 | 后端: history API + SQLite; 前端: HistoryList.tsx |
| **P1** | 格式选择优化 | 提升体验 | P0-解析 | 0.5 天 | 前端: VideoFormatPanel/AudioFormatPanel 数据源切换 |
| **P1** | 加载/错误状态 | 提升体验 | P0 | 1 天 | 前端: 全局 loading/error 状态管理 |
| **P1** | 前端 API 层封装 | 提升体验 | 无 | 0.5 天 | 前端: lib/api.ts 新增文件 |
| **P2** | 多任务下载队列 | 基础补全 | P0-下载 | 1-2 天 | 后端: 下载队列管理器; 前端: 任务列表组件 |
| **P2** | 后处理支持 | 基础补全 | P0-下载 | 1 天 | 后端: postprocessor 配置传递; 前端: 配置映射 |
| **P2** | 设置页面 | 基础补全 | P0 | 0.5 天 | 前端: Settings.tsx 设置页路由补充 |
| **P2** | TypeScript strict | 基础补全 | 无 | 1 天 | 前端 tsconfig.json + 类型修复 |
| **P3** | 进度持久化恢复 | 高级功能 | P0-下载 | 1-2 天 | 后端: 断点续传追踪 |
| **P3** | 批量 URL 支持 | 高级功能 | P0-解析 | 1 天 | 前端: 批量输入; 后端: 批量解析 |
| **P3** | 播放列表支持 | 高级功能 | P3-批量 | 2 天 | 后端: 播放列表展开 |
| **P3** | 仪表盘/统计 | 高级功能 | P2-历史 | 1-2 天 | 前端: 统计页面 |

### 3.3 阶段划分

```
阶段一 (P0) ──→ 阶段二 (P1) ──→ 阶段三 (P2) ──→ 阶段四 (P3)
 核心闭环        体验提升         基础补全         高级功能
```

---

## 4. 第一阶段：MVP 核心流程

### 4.1 目标

实现"输入 URL → 解析格式 → 选择配置 → 下载 → 实时进度 → 完成"的完整闭环，**彻底替换 Mock 数据**。

### 4.2 后端最小实现

#### 4.2.1 `backend/requirements.txt`

```
fastapi>=0.115.0
uvicorn>=0.34.0
yt-dlp>=2026.03.17
pydantic>=2.0
```

#### 4.2.2 `backend/core/extractor.py` — URL 解析封装

```python
import json
from yt_dlp import YoutubeDL

def extract_video_info(url: str, options: dict = None) -> dict:
    """使用 yt-dlp 提取视频信息"""
    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'extract_flat': False,
        'skip_download': True,  # 仅提取信息，不下载
    }
    if options:
        ydl_opts.update(options)

    with YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=False)
        # 标准化输出
        return _normalize_info(info)

def _normalize_info(info: dict) -> dict:
    """将 yt-dlp 的原始 info_dict 转换为前端可用格式"""
    formats = info.get('formats', [])
    video_formats = []
    audio_formats = []

    for fmt in formats:
        # 分离视频流和音频流
        if fmt.get('vcodec') != 'none' and fmt.get('acodec') == 'none':
            video_formats.append({
                'id': fmt['format_id'],
                'resolution': f"{fmt.get('width', '?')}x{fmt.get('height', '?')}",
                'fps': fmt.get('fps') or 0,
                'filesize': _human_size(fmt.get('filesize')),
                'tbr': f"{fmt.get('tbr', 0):.0f}k",
                'vcodec': fmt.get('vcodec', ''),
                'note': fmt.get('format_note', ''),
            })
        elif fmt.get('acodec') != 'none' and fmt.get('vcodec') == 'none':
            audio_formats.append({
                'id': fmt['format_id'],
                'bitrate': f"{fmt.get('abr', 0):.0f}kbps",
                'filesize': _human_size(fmt.get('filesize')),
                'acodec': fmt.get('acodec', ''),
                'note': fmt.get('format_note', ''),
            })

    return {
        'id': info.get('id', ''),
        'title': info.get('title', ''),
        'description': info.get('description', ''),
        'duration': _format_duration(info.get('duration')),
        'duration_seconds': info.get('duration'),
        'thumbnail': info.get('thumbnail', ''),
        'webpage_url': info.get('webpage_url', ''),
        'uploader': info.get('uploader', ''),
        'upload_date': info.get('upload_date', ''),
        'view_count': info.get('view_count'),
        'like_count': info.get('like_count'),
        'video_formats': video_formats,
        'audio_formats': audio_formats,
        'subtitles': list(info.get('subtitles', {}).keys()) if info.get('subtitles') else [],
        'automatic_captions': list(info.get('automatic_captions', {}).keys()) if info.get('automatic_captions') else [],
    }

def _human_size(size):
    if not size:
        return '--'
    for unit in ['B', 'KiB', 'MiB', 'GiB']:
        if size < 1024:
            return f"{size:.1f} {unit}"
        size /= 1024
    return f"{size:.1f} GiB"

def _format_duration(seconds):
    if not seconds:
        return '--:--'
    h, r = divmod(int(seconds), 3600)
    m, s = divmod(r, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"
```

#### 4.2.3 `backend/core/downloader.py` — 下载管理

```python
import asyncio
import json
import uuid
from typing import Optional
from yt_dlp import YoutubeDL

# 内存中的下载任务表（生产环境应改为数据库）
download_tasks: dict[str, dict] = {}

# SSE 客户端连接表
sse_clients: dict[str, list[asyncio.Queue]] = {}

class DownloadManager:
    @staticmethod
    async def start_download(
        url: str,
        format_spec: str,
        output_dir: str,
        filename_template: str,
        postprocessors: list = None,
    ) -> str:
        task_id = str(uuid.uuid4())[:8]
        download_tasks[task_id] = {
            'id': task_id,
            'url': url,
            'status': 'preparing',
            'progress': 0,
            'speed': None,
            'eta': None,
            'filename': None,
            'error': None,
        }
        sse_clients[task_id] = []

        # 异步执行下载
        asyncio.create_task(DownloadManager._run_download(
            task_id, url, format_spec, output_dir, filename_template, postprocessors
        ))
        return task_id

    @staticmethod
    async def _run_download(task_id, url, format_spec, output_dir, filename_template, postprocessors):
        def progress_hook(d):
            """yt-dlp 进度回调"""
            status = d.get('status')
            if status == 'downloading':
                total = d.get('total_bytes') or d.get('total_bytes_estimate') or 0
                downloaded = d.get('downloaded_bytes', 0)
                progress = (downloaded / total * 100) if total > 0 else 0
                download_tasks[task_id].update({
                    'status': 'downloading',
                    'progress': round(progress, 1),
                    'speed': d.get('speed'),
                    'eta': d.get('eta'),
                    'filename': d.get('filename'),
                })
                DownloadManager._notify_clients(task_id, {
                    'type': 'progress',
                    'task_id': task_id,
                    'progress': round(progress, 1),
                    'speed': d.get('speed'),
                    'eta': d.get('eta'),
                    'downloaded_bytes': downloaded,
                    'total_bytes': total,
                })
            elif status == 'finished':
                download_tasks[task_id].update({
                    'status': 'post_processing',
                    'progress': 100,
                    'filename': d.get('filename'),
                })
                DownloadManager._notify_clients(task_id, {
                    'type': 'progress',
                    'task_id': task_id,
                    'progress': 100,
                    'filename': d.get('filename'),
                    'status': 'finished',
                })

        opts = {
            'quiet': True,
            'no_warnings': True,
            'format': format_spec,
            'outtmpl': f"{output_dir}/{filename_template}",
            'progress_hooks': [progress_hook],
            'writethumbnail': False,  # 由前端配置控制
            'writesubtitles': False,
        }
        if postprocessors:
            opts['postprocessors'] = postprocessors

        try:
            loop = asyncio.get_event_loop()
            await loop.run_in_executor(None, lambda: _sync_download(url, opts))
        except Exception as e:
            download_tasks[task_id].update({'status': 'error', 'error': str(e)})
            DownloadManager._notify_clients(task_id, {
                'type': 'error', 'task_id': task_id, 'error': str(e)
            })

    @staticmethod
    def _notify_clients(task_id: str, data: dict):
        for queue in sse_clients.get(task_id, []):
            queue.put_nowait(data)


def _sync_download(url, opts):
    with YoutubeDL(opts) as ydl:
        ydl.download([url])
```

#### 4.2.4 SSE 端点 (`backend/main.py`)

```python
from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse
import asyncio

app = FastAPI(title="yt-dlp Web API")

@app.get("/api/progress/{task_id}")
async def stream_progress(task_id: str):
    queue = asyncio.Queue()
    sse_clients.setdefault(task_id, []).append(queue)

    async def event_generator():
        try:
            while True:
                data = await queue.get()
                yield f"data: {json.dumps(data)}\n\n"
                if data.get('type') in ('completed', 'error'):
                    break
        finally:
            if task_id in sse_clients:
                sse_clients[task_id].remove(queue)
                if not sse_clients[task_id]:
                    del sse_clients[task_id]

    return StreamingResponse(event_generator(), media_type="text/event-stream")
```

### 4.3 前端最小改动

#### 4.3.1 新增 `lib/api.ts` — API 封装层

```typescript
const API_BASE = 'http://localhost:8000'

export const api = {
  async parseUrl(url: string) {
    const res = await fetch(`${API_BASE}/api/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    })
    if (!res.ok) {
      const err = await res.json()
      throw new Error(err.detail || '解析失败')
    }
    return res.json()
  },

  async startDownload(params: {
    url: string
    format: string
    outputDir: string
    filenameTemplate: string
    audioOnly?: boolean
    subtitleEnabled?: boolean
    thumbnailEnabled?: boolean
  }) {
    const res = await fetch(`${API_BASE}/api/download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    if (!res.ok) throw new Error('启动下载失败')
    return res.json()
  },

  subscribeProgress(taskId: string, callbacks: {
    onProgress: (data: any) => void
    onError: (error: string) => void
    onComplete: () => void
  }) {
    const es = new EventSource(`${API_BASE}/api/progress/${taskId}`)
    es.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (data.type === 'progress') callbacks.onProgress(data)
      else if (data.type === 'completed') {
        callbacks.onComplete()
        es.close()
      }
      else if (data.type === 'error') {
        callbacks.onError(data.error)
        es.close()
      }
    }
    es.onerror = () => {
      callbacks.onError('连接断开')
      es.close()
    }
    return () => es.close()
  },
}
```

#### 4.3.2 `store/downloadStore.ts` — 新增字段

```typescript
interface DownloadStore {
  // 现有字段...
  // [新增] 视频完整信息（来自后端）
  videoInfo: VideoInfo | null
  videoFormats: VideoFormat[]
  audioFormats: AudioFormat[]
  // [新增] 加载/错误状态
  isParsing: boolean
  parseError: string | null
  downloadTasks: DownloadTask[]  // 支持多任务
}

interface VideoInfo {
  id: string
  title: string
  description: string
  duration: string
  thumbnail: string
  webpageUrl: string
  uploader: string
  subtitles: string[]
}

interface DownloadTask {
  id: string
  url: string
  title: string
  status: 'pending' | 'preparing' | 'downloading' | 'post_processing' | 'completed' | 'error'
  progress: number
  speed: number | null
  eta: number | null
  filename: string | null
  error: string | null
}
```

#### 4.3.3 `pages/Download.tsx` — 数据源切换

```typescript
// 原代码使用 mockVideoInfo → 改为从 Store 读取后端数据
const { videoInfo, videoFormats, audioFormats, isParsing, parseError } = useDownloadStore()

// 使用 videoInfo 替代 mockVideoInfo
// 使用 videoFormats 替代 mockVideoFormats
// 使用 audioFormats 替代 mockAudioFormats
```

#### 4.3.4 `components/DownloadConfig.tsx` — 真实下载对接

```typescript
// 原模拟下载逻辑替换为真实 API 调用
const handleDownload = useCallback(async () => {
  setDownloadState('downloading')
  try {
    const { taskId } = await api.startDownload({
      url: currentUrl,
      format: `${selectedVideo}+${selectedAudio}`,
      outputDir: config.outputDir,
      filenameTemplate: config.filenameTemplate,
      audioOnly: config.audioOnly,
      subtitleEnabled: config.subtitleEnabled,
      thumbnailEnabled: config.thumbnailEnabled,
    })
    setDownloadTaskId(taskId)
  } catch (err) {
    setDownloadState('idle')
    // 显示错误
  }
}, [currentUrl, selectedVideo, selectedAudio, config])

// SSE 订阅进度
useEffect(() => {
  if (!downloadTaskId) return
  const unsubscribe = api.subscribeProgress(downloadTaskId, {
    onProgress: (data) => setProgress(data.progress),
    onError: (err) => { /* 显示错误 */ },
    onComplete: () => setDownloadState('completed'),
  })
  return unsubscribe
}, [downloadTaskId])
```

### 4.4 第一阶段改动文件清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `backend/` (新目录) | 新增 | 完整 Python 后端 |
| `frontend/src/lib/api.ts` | 新增 | API 调用封装 |
| `frontend/src/store/downloadStore.ts` | 修改 | 增加视频信息/任务/状态字段 |
| `frontend/src/pages/Download.tsx` | 修改 | 替换 Mock 数据为 API 调用 |
| `frontend/src/components/DownloadConfig.tsx` | 修改 | 替换模拟下载为真实 API |
| `frontend/src/components/VideoFormatPanel.tsx` | 修改 | 数据源切换 |
| `frontend/src/components/AudioFormatPanel.tsx` | 修改 | 数据源切换 |
| `frontend/src/pages/Home.tsx` | 修改 | 添加解析加载态 |
| `frontend/src/types/index.ts` | 修改 | 新增 VideoInfo/DownloadTask |

---

## 5. 第二阶段：功能完善

### 5.1 目标

- 下载历史记录持久化
- 格式选择优化（适配 yt-dlp 原始格式数据）
- 完善的加载/错误/空状态处理
- 设置页面初步的设置页面

### 5.2 历史记录系统

#### 后端 SQLite 模型 (`backend/db/models.py`)

```python
from sqlalchemy import Column, Integer, String, DateTime, Float, Boolean

class DownloadRecord(Base):
    __tablename__ = 'downloads'

    id = Column(Integer, primary_key=True, autoincrement=True)
    task_id = Column(String, unique=True)
    url = Column(String, nullable=False)
    title = Column(String)
    file_path = Column(String)
    format_spec = Column(String)
    file_size = Column(Float)  # bytes
    duration = Column(Float)   # seconds
    status = Column(String)    # success / failed
    error_message = Column(String, nullable=True)
    created_at = Column(DateTime)
    completed_at = Column(DateTime, nullable=True)
```

#### 前端 HistoryList 适配

```typescript
// store 增加 history 字段
history: DownloadRecord[]
historyLoading: boolean

// 页面挂载时加载
useEffect(() => {
  api.getHistory().then(setHistory)
}, [])
```

### 5.3 格式选择优化

yt-dlp 返回的格式比当前 Mock 数据复杂得多，需要处理：

- **视频+音频混合格式**（如 18: 640x360 mp4a + avc1）
- **仅视频格式**（如 137: 1080p avc1, 无音频）
- **仅音频格式**（如 140: m4a audio only）
- **格式 ID 自定义**（部分提取器用非数字 ID）

建议修改前端 `VideoFormat` 类型：

```typescript
interface VideoFormat {
  id: string
  // ...
  hasAudio: boolean        // [新增] 是否已包含音频流
  isAudioOnly: boolean     // [新增] 是否纯音频
  protocol: string         // [新增] 协议 (http, m3u8, dash...)
}

// 新增加一个 combined 格式列表（视频+音频直接合并的推荐）
interface CombinedFormat {
  id: string
  video: VideoFormat | null
  audio: AudioFormat | null
  note: string
  filesize: string
}
```

### 5.4 5.3 加载/错误状态 UI

每个组件都需要覆盖的状态：

```typescript
type ViewState = 'loading' | 'empty' | 'error' | 'data'
```

- **UrlInput**: 解析中旋转动画、解析失败错误提示
- **FormatPanels**: 加载中骨架屏
- **DownloadConfig**: 下载中进度条、错误重试按钮
- **HistoryList**: 加载中、空历史、错误重试

---

## 6. 第三阶段：高级功能

### 6.1 多任务下载队列

```python
# backend/core/downloader.py
class DownloadQueue:
    def __init__(self, max_concurrent=3):
        self.queue = asyncio.Queue()
        self.active = set()
        self.max_concurrent = max_concurrent

    async def add_task(self, url, opts):
        task_id = str(uuid.uuid4())[:8]
        await self.queue.put((task_id, url, opts))
        self._schedule()
        return task_id

    async def _worker(self):
        while True:
            task_id, url, opts = await self.queue.get()
            self.active.add(task_id)
            await DownloadManager._run_download(task_id, url, opts)
            self.active.remove(task_id)
```

### 6.2 后处理集成

将前端「输出格式」「字幕」「缩略图」等配置映射为 yt-dlp 后处理器参数：

```python
def build_postprocessors(config: DownloadConfig) -> list:
    pps = []

    # []
    if config.outputFormat in ('mp4', 'mkv', 'webm', 'avi'):
        pps.append({
            'key': 'FFmpegVideoConvertor',
            'preferedformat': config.outputFormat,
        })
    if config.subtitleEnabled:
        pps.append({
            'key': 'FFmpegEmbedSubtitle',
        })
    if config.thumbnailEnabled:
        pps.append({
            'key': 'EmbedThumbnail',
        })
    if config.audioOnly:
        pps.append({
            'key': 'FFmpegExtractAudio',
            'preferredcodec': 'mp3',
        })
    return pps
```

### 6.3 播放列表支持

```python
# yt-dlp 原生支持播放列表
info = ydl.extract_info(url, download=False)
if info.get('_type') == 'playlist':
    entries = info['entries']  # 子视频列表
    for entry in entries:
        # 单独处理每个条目
```

---

## 7. API 接口规范

### 7.1 详细端点定义

#### `POST /api/parse` — 解析 URL

**请求体:**
```json
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "options": {
    "extract_flat": false,
    "cookies_from_browser": null
  }
}
```

**成功响应 (200):**
```json
{
  "id": "dQw4w9WgXcQ",
  "title": "Rick Astley - Never Gonna Give You Up (Official Music Video)",
  "description": "...",
  "duration": "3:32",
  "duration_seconds": 212,
  "thumbnail": "https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg",
  "webpage_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "uploader": "Rick Astley",
  "upload_date": "20091025",
  "view_count": 1500000000,
  "like_count": 15000000,
  "video_formats": [
    {
      "id": "137",
      "resolution": "1920x1080",
      "fps": 30,
      "filesize": "285.3 MiB",
      "tbr": "4500k",
      "vcodec": "avc1.640028",
      "note": "1080p"
    }
  ],
  "audio_formats": [...],
  "subtitles": ["en", "zh-Hans"],
  "automatic_captions": ["en", "zh-Hans"]
}
```

**错误响应 (4xx):**
```json
{
  "detail": "不支持的 URL 或视频不可用"
}
```

#### `POST /api/download` — 启动下载

**请求体:**
```json
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "video_format_id": "137+140",
  "output_dir": "~/Downloads/videos",
  "filename_template": "%(title)s-%(id)s.%(ext)s",
  "options": {
    "audio_only": false,
    "subtitle_enabled": true,
    "thumbnail_enabled": false,
    "output_format": "mp4",
    "proxy": null,
    "rate_limit": null
  }
}
```

**成功响应 (200):**
```json
{
  "task_id": "a1b2c3d4",
  "status": "preparing"
}
```

#### `GET /api/progress/{task_id}` — SSE 进度流

```
SSE 流格式:
event: message
data: {"type": "progress", "task_id": "a1b2c3d4", "progress": 45.2, "speed": 5242880, "eta": 30, ...}

event: message
data: {"type": "completed", "task_id": "a1b2c3d4", "filename": "~/Downloads/videos/Never_Gonna.mp4"}

event: message
data: {"type": "error", "task_id": "a1b2c3d4", "error": "下载被中断"}
```

#### `GET /api/tasks` — 任务列表

```json
{
  "tasks": [
    {
      "id": "a1b2c3d4",
      "url": "...",
      "title": "...",
      "status": "downloading",
      "progress": 45.2,
      "speed": 5242880,
      "eta": 30,
      "created_at": "2026-05-18T10:30:00Z"
    }
  ]
}
```

#### `POST /api/cancel/{task_id}` — 取消下载

#### `GET /api/history` — 下载历史

```json
{
  "records": [
    {
      "id": 1,
      "title": "...",
      "url": "...",
      "file_path": "...",
      "duration": "3:32",
      "file_size": 285300000,
      "status": "success",
      "downloaded_at": "2026-05-18T10:35:00Z"
    }
  ]
}
```

#### `GET /api/extractors` — 已加载提取器列表

#### `GET /api/version` — yt-dlp 版本信息

#### `POST /api/update` — 更新 yt-dlp

### 7.2 API 版本化策略

推荐使用 URL 前缀 `/api/v1/`：

```
/api/v1/parse
/api/v1/download
/api/v1/progress/{task_id}
```

以便未来兼容版本升级。

### 7.3 请求/响应通用规范

- **所有请求体**: JSON (`Content-Type: application/json`)
- **所有响应**: JSON (除 SSE 流)
- **错误格式**: `{"detail": "message"}` (FastAPI 默认)
- **认证**: 第一阶段无认证（本地运行），后续可加 API Key

---

## 8. 数据模型对照

### 8.1 yt-dlp info_dict 字段 → 前端类型映射

| yt-dlp 原始字段 | 后端标准化 | 前端类型 | 使用组件 |
|----------------|-----------|---------|---------|
| `info['id']` | `id` | `VideoInfo.id` | Download |
| `info['title']` | `title` | `VideoInfo.title` | Download, 下载完成弹窗 |
| `info['description']` | `description` | `VideoInfo.description` | (预留) 详情展示 |
| `info['duration']` | `duration_seconds` → `duration` (格式化) | `VideoInfo.duration` | Download, HistoryList |
| `info['thumbnail']` | `thumbnail` | `VideoInfo.thumbnail` | Download (封面+预览) |
| `info['webpage_url']` | `webpage_url` | `VideoInfo.webpageUrl` | (预留) 链接跳转 |
| `info['uploader']` | `uploader` | `VideoInfo.uploader` | (预留) 作者信息 |
| `info['upload_date']` | `upload_date` | `VideoInfo.uploadDate` | (预留) |
| `info['view_count']` | `view_count` | `number` | (预留) |
| `info['formats'][].format_id` | `id` | `VideoFormat.id` / `AudioFormat.id` | FormatPanels |
| `info['formats'][].width` | resolution 计算 | `VideoFormat.resolution` | VideoFormatPanel |
| `info['formats'][].height` | resolution 计算 | `VideoFormat.resolution` | VideoFormatPanel |
| `info['formats'][].fps` | `fps` | `VideoFormat.fps` | VideoFormatPanel |
| `info['formats'][].filesize` | 人类可读 | `VideoFormat.filesize` | FormatPanels |
| `info['formats'][].tbr` | `tbr` + `k` | `VideoFormat.tbr` | VideoFormatPanel |
| `info['formats'][].vcodec` | `vcodec` | `VideoFormat.vcodec` | VideoFormatPanel |
| `info['formats'][].acodec` | `acodec` | `AudioFormat.acodec` | AudioFormatPanel |
| `info['formats'][].abr` | `abr` + `kbps` | `AudioFormat.bitrate` | AudioFormatPanel |
| `info['formats'][].format_note` | `note` | `note` | FormatPanels |
| `info['subtitles']` | keys 列表 | `VideoInfo.subtitles` | DownloadConfig 复选框 |
| `info['automatic_captions']` | keys 列表 | `VideoInfo.automaticCaptions` | (预留) |

### 8.2 关键差异与处理

1. **格式分离**: yt-dlp 的 `formats` 数组包含所有类型。后端需按 `vcodec`/`acodec` 分离为 `video_formats` 和 `audio_formats`
2. **文件大小**: yt-dlp 返回 `int(bytes)`，前端需要 `string(人类可读)`
3. **时长**: yt-dlp 返回 `int(秒)`，前端需要 `string(MM:SS 或 H:MM:SS)`
4. **格式 ID**: yt-dlp 的 format_id 可能包含自定义字符串（非数字），前端需直接透传
5. **mixed 格式**: 部分格式同时包含视频和音频流（如格式 18），适合不需要分离下载的场景

### 8.3 转换层位置

```
yt-dlp info_dict (Python dict)
        │
        ▼
backend/core/extractor.py ← 数据标准化层
        │                  (分离 video/audio formats,
        ▼                  格式化文件大小/时长)
API Response (JSON)
        │
        ▼
frontend/lib/api.ts ← 可选二次处理
        │            (补充类型断言)
        ▼
Zustand Store (typed)
        │
        ▼
React Components (render)
```

---

## 9. 后端实现要点

### 9.1 FastAPI 应用启动

```python
# backend/main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.parse import router as parse_router
from api.download import router as download_router
from api.history import router as history_router

app = FastAPI(title="yt-dlp Web Backend", version="0.1.0")

# CORS（开发阶段允许跨域）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:4173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(parse_router, prefix="/api/v1")
app.include_router(download_router, prefix="/api/v1")
app.include_router(history_router, prefix="/api/v1")
```

### 9.2 异步下载关键挑战

yt-dlp 的 `YoutubeDL` 是**同步**库，需要在 asyncio 中通过 `run_in_executor` 运行：

```python
loop = asyncio.get_event_loop()
await loop.run_in_executor(None, lambda: ydl.download([url]))
```

**线程安全问题**：每个下载任务应使用独立的 `YoutubeDL` 实例和 `params`。

### 9.3 配置传递链

```
前端 UI → Zustand Config → API 请求
    ↓                          ↓
DownloadConfigPanel 选择                  FastAPI 路由
(outputFormat,              ↓
 audioOnly,               build_params()
 subtitleEnabled,           ↓
 thumbnailEnabled)        build_postprocessors()
                               ↓
                          YoutubeDL(params)
```

### 9.4 安装与启动脚本

```python
# backend/main.py (添加 CLI 支持)
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
```

```bash
# 启动命令
pip install -r backend/requirements.txt
python backend/main.py
# 或
uvicorn backend.main:app --reload --port 8000
```

### 9.5 项目根目录 package.json 添加

```json
{
  "scripts": {
    "dev": "npm run dev:frontend & npm run dev:backend",
    "dev:frontend": "cd frontend && vite",
    "dev:backend": "cd backend && uvicorn main:app --reload --port 8000",
    "dev": "concurrently \"npm run dev:frontend\" \"npm run dev:backend\""
  }
}
```

---

## 10. 前端改动清单

### 10.1 所有改动文件汇总

| 文件 | 改动类型 | 改动内容 | 阶段 |
|------|----------|---------|------|
| `src/lib/api.ts` | **新增** | API 封装层（parse/download/progress/history） | P0 |
| `src/types/index.ts` | 修改 | 添加 VideoInfo, DownloadTask, ApiResponse 类型 | P0 |
| `src/store/downloadStore.ts` | 修改 | 增加 videoInfo/videoFormats/audioFormats/tasks 状态 | P0 |
| `src/pages/Home.tsx` | 修改 | UrlInput 绑定 parse API、添加 loading 状态 | P0 |
| `src/pages/Download.tsx` | 修改 | 替换 mockVideoInfo 为 store 中 videoInfo | P0 |
| `src/components/UrlInput.tsx` | 修改 | 解析中禁用、错误提示 UI | P0 |
| `src/components/VideoFormatPanel.tsx` | 修改 | 数据源从 mock → store.videoFormats | P0 |
| `src/components/AudioFormatPanel.tsx` | 修改 | 数据源从 mock → store.audioFormats | P0 |
| `src/components/DownloadConfig.tsx` | **重写** | 替换模拟下载为 API 调用 + SSE 进度 | P0 |
| `src/store/downloadStore.ts` | 修改 | 增加 history/historyLoading 字段 | P1 |
| `src/components/HistoryList.tsx` | 修改 | 数据源切换 + 加载/空状态 | P1 |
| `src/pages/Home.tsx` | 修改 | HistoryList 数据源切换 | P1 |
| `src/components/Empty.tsx` | 修改 | 增加更多占位场景 | P1 |
| `src/pages/Download.tsx` | 修改 | 增加加载/错误处理 | P1 |
| `src/pages/Download.tsx` | 修改 | 取消下载按钮（绑定 cancel API） | P2 |
| `src/store/downloadStore.ts` | 修改 | 多任务队列管理 | P2 |
| `src/pages/Settings.tsx` | **新增** | 设置页面（代理/默认路径等） | P2 |
| `src/store/downloadStore.ts` | 修改 | 设置持久化 | P2 |
| `src/types/index.ts` | 修改 | 支持播放列表/批量 | P3 |
| `src/pages/Home.tsx` | 修改 | 批量 URL 输入 UI | P3 |

### 10.2 前端需要安装的新依赖

```
# 当前项目无需新增依赖
# SSE 使用浏览器原生 EventSource API
# HTTP 使用浏览器原生 fetch API
```

### 10.3 环境变量配置

```env
# 开发环境
VITE_API_BASE=http://localhost:8000/api/v1
```

```typescript
// lib/api.ts
const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000/api/v1'
```

### 10.4 开发代理配置

```typescript
// vite.config.ts (新增代理)
export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
```

---

## 11. 错误处理与边界情况

### 11.1 完整的错误码体系

| HTTP 状态码 | 前端处理 | 后端触发条件 |
|------------|---------|------------|
| 200 | 正常处理 | 请求成功 |
| 400 | 显示"请求参数有误" | 缺少 url 字段 |
| 422 | 显示"URL 格式无效" | URL 格式校验失败 |
| 500 | 显示"服务器内部错误"+ 重试按钮 | yt-dlp 提取异常 |
| 502 | 显示"后端服务未启动" | yt-dlp 进程异常 |
| 504 | 显示"请求超时" | 解析超过 30s |

### 11.2 需要处理的边界情况

| 场景 | 后端处理 | 前端表现 |
|------|---------|---------|
| URL 不支持 | 返回 400 | 输入框下方显示红色错误提示 |
| 私密/会员视频 | 返回含错误信息的 JSON | 显示"该视频需要登录" |
| 地区限制视频 | yt-dlp 抛出 GeoRestrictedError | 提示"该视频在您所在地区不可用" |
| 视频已下架 | 返回 404 错误 | 显示"视频已不可用" |
| 无可用格式 | 返回空 formats 数组 | FormatPanels 显示空状态 |
| 播放列表 | 返回 `_type: playlist` 视频列表 | 显示播放列表选择器 |
| 直播流 | 检测 `is_live: true` | 特殊处理，提示不支持直播下载 |
| 超大文件 (>4GB) | 正常返回格式信息 | 文件大小旁显示警告「大文件下载可能较慢」 |
| 并发下载过多 | 返回 429 | 显示"下载队列已满" |
| 磁盘空间不足 | 下载过程中抛出错误 | 进度条变为错误状态 |
| 网络断开 | 下载超时/重试 | 进度条暂停 + "网络连接断开，是否重试？" |

### 11.3 重试机制

```python
# 下载重试（后端）
MAX_RETRIES = 3
RETRY_DELAYS main [5, 15, 30]  # 秒

# 前端重连（SSE）
EventSource 自动重连（浏览器原生行为）
手动重试按钮（用户触发）
```

---

## 12. 安全与性能考虑

### 12.1 安全措施

| 类型 | 措施 |
|------|------|
| **CORS** | 仅本地开发** | 只允许 localhost 来源 |
| **URL 校验** | 后端校验 URL 格式，防止 SSRF |
| **路径遍历** | 对 `outputDir` 和 `filenameTemplate` 做路径安全检查 |
| **超时控制** | 解析 30s 超时、下载 24h 超时 |
| **磁盘限制** | 可配置最大下载大小，防止磁盘占满 |
| **并发控制** | 默认最大 3 个并发下载 |
| **依赖最小化** | 仅引入必要的 Python 包 |

### 12.2 性能优化

| 场景 | 优化方案 |
|------|---------|
| 快速重复解析 | 后端加内存缓存（LRU Cache），相同 URL 5 分钟内复用 |
| 大数据播放列表 | `extract_flat: True` 仅获取标题和 ID |
| 大文件下载 | 流式写入，不分块加载到内存 |
| 大量历史记录 | 前端分页，后端 SQLite LIMIT/OFFSET |
| 格式列表过长 | 后端可以增加 `format_sort` 默认排序 |

### 12.3 缓存策略

```python
from functools import lru_cache

@lru_cache(maxsize=128)
def extract_video_info_cached(url: str, options_str: str = ''):
    """带缓存的视频解析，避免重复网络请求"""
    options = json.loads(options_str) if options_str else {}
    return extract_video_info(url, options)
```

---

## 13. 开发路线图

### 13.1 分阶段里程碑

```
阶段一：MVP（预计 3-5 天）
├── 第一天：搭建后端骨架
│   ├── 创建 backend/ 目录结构
│   ├── FastAPI 应用 + CORS
│   ├── /api/parse 端点（返回 Mock → 真实解析）
│   └── 前端 api.ts 封装
├── 第二天：核心流程打通
│   ├── UrlInput → parse API → 展示结果（替换 Mock）
│   ├── 格式 Panel 数据源切换
│   └── 加载/错误状态基础处理
├── 第三天：真实下载流程
│   ├── /api/download（同步 → 后台异步）
│   ├── SSE 进度推送
│   ├── DownloadConfig 真实下载对接
│   └── 下载完成弹窗
├── 第四天：打磨验证
│   ├── 安装包
编译 typo 修复
│   ├── 边界情况测试
│   └── 桌上测试

阶段二：体验提升（预计 2-3 天）
├── 第五天：历史记录
│   ├── SQLite 数据库建表
│   ├── /api/history 端点
│   └── HistoryList 数据源切换
├── 第六天：用户体验优化
│   ├── 全局 loading/skeleton 加载骨架
│   ├── 错误提示 Toast 组件
│   ├── 空状态组件完善
│   └── 设置页面占位
└── 第七天：格式选择优化
    ├── 适配混合格式（video+audio combined）
    ├── 格式排序（按分辨率/文件大小）
    └── 默认选中最佳格式

阶段三：功能完善（预计 3-5 天，不连续）
├── 后处理集成（输出格式转换/字幕嵌入等）
├── 多任务下载队列
├── 设置页面（代理/默认路径/FFmpeg 路径等）
├── 取消下载功能
├── TypeScript strict 模式启用
└── 集成测试

阶段四：高级功能（未来迭代）
├── 播放列表支持
├── 批量 URL 导入
├── 下载统计仪表盘
├── 断点续传进度持久化
├── Docker 化部署
└── 支持 Wi-Fi/i18n
```

### 13.2 验证清单

每个阶段完成后验证：

- [ ] 前端开发服务器正常启动 (`npm run dev`)
- [ ] 后端服务正常启动 (`uvicorn backend.main:app`)
- [ ] 前后端通信正常（CORS 无错误）
- [ ] 真实 URL 解析正确（YouTube / Bilibili 等主流站点）
- [ ] 格式选择生效（选择的格式 ID 正确传递到后端）
- [ ] 下载正常完成（文件写入磁盘）
- [ ] 进度条实时更新（SSE 推送无延迟）
- [ ] 错误场景处理正常（无效 URL、网络断开）
- [ ] 前端构建无错误 (`npm run build`)
- [ ] 代码风格规范 (`npm run lint`)

### 13.3 潜在风险与缓解方案

| 风险 | 概率 | 影响 | 缓解方案 |
|------|------|------|------|
| yt-dlp 版本不兼容 | 低 | 高 | 锁定 `>=2026.03.17` 版本，提供版本检查接口 |
| 大面积反爬升级 | 中 | 高 | 更新 yt-dlp 版本，配置 `impersonate` 参数 |
| 长时间下载阻塞 | 高 | 中 | 异步执行 + 超时控制 + SSE 推送，前端有取消按钮 |
| 磁盘空间不足 | 中 | 中 | 下载前检查磁盘空间，下载过程中监控 |
| 前端 Mock 数据与真实数据格式不匹配 | 高 | 中 | 后端标准化层做格式转换，前端类型对齐后验证 |
| Python 环境兼容问题 | 中 | 低 | 提供 requirements.txt + Docker 两种部署方式 |

---

## 附录 A：启动命令速查

```bash
# 启动后端
cd backend
pip install -r requirements.txt
python main.py
# http://localhost:8000/docs (Swagger UI)
# http://localhost:8000/redoc (ReDoc)

# 启动前端
cd frontend
npm install
npm run dev
# http://localhost:5173

# 同时启动（需要安装 concurrently）
npm run dev
```

## 附录 B：参考文件路径

| 文件 | 路径 |
|------|------|
| yt-dlp 后端调查报告 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-master/report.md` |
| yt-dlp Web 前端调查报告 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-web/report-web.md` |
| yt-dlp 核心引擎 API | `/Users/obaby/Desktop/yt-dlp/yt-dlp-master/yt_dlp/YoutubeDL.py` |
| yt-dlp CLI 入口 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-master/yt_dlp/__init__.py` |
| 前端 Store 定义 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/store/downloadStore.ts` |
| 前端类型定义 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/types/index.ts` |
| 前端 Mock 数据 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/data/mockData.ts` |