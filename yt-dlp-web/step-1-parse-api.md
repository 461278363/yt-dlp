# Step 1：URL 解析 API + 前端对接

> **优先级**: P0（核心流程第一步）
> **前置依赖**: Step 0（后端骨架就绪）
> **预期工时**: 1 天
> **目标**: 实现「输入 URL → 解析 → 展示视频信息和格式列表」的完整链路

---

## 一、任务清单

- [ ] 后端: 实现 `core/extractor.py`（yt-dlp 提取封装）
- [ ] 后端: 实现 `api/parse.py`（POST /api/parse 端点）
- [ ] 后端: 注册路由到 `main.py`
- [ ] 前端: 新建 `lib/api.ts`（API 封装层）
- [ ] 前端: 修改 `types/index.ts`（新增 VideoInfo 等类型）
- [ ] 前端: 修改 `store/downloadStore.ts`（增加视频信息/加载状态）
- [ ] 前端: 修改 `pages/Home.tsx`（解析逻辑绑定）
- [ ] 前端: 修改 `pages/Download.tsx`（数据源切换）

---

## 二、后端实现

### 2.0);.0); `backend/core/extractor.py` — URL 提取封装

```python
import json
from yt_dlp import YoutubeDL


def extract_video_info(url: str, options: dict = None) -> dict:
    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'extract_flat': False,
        'skip_download': True,
    }
    if options:
        ydl_opts.update(options)
    try:
        with YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            return _normalize_info(info)
    except Exception as e:
        raise ValueError(f"解析失败: {str(e)}")


def _normalize_info(info: dict) -> dict:
    formats = info.get('formats', [])
    video_formats = []
    audio_formats = []

    for fmt in formats:
        vcodec = fmt.get('vcodec', 'none')
        acodec = fmt.get('acodec', 'none')

        if vcodec != 'none' and acodec == 'none':
            video_formats.append({
                'id': fmt['format_id'],
                'resolution': f"{fmt.get('width', '?')}x{fmt.get('height', '?')}",
                'fps': fmt.get('fps') or 0,
                'filesize': _human_size(fmt.get('filesize')),
                'tbr': f"{fmt.get('tbr', 0):.0f}k",
                'vcodec': vcodec,
                'note': fmt.get('format_note', ''),
            })
        elif acodec != 'none' and vcodec == 'none':
            audio_formats.append({
                'id': fmt['format_id'],
                'bitrate': f"{fmt.get('abr', 0):.0f}kbps",
                'filesize': _human_size(fmt.get('filesize')),
                'acodec': acodec,
                'note': fmt.get('format_note', ''),
            })

    # 混合格式 video+audio
    for fmt in formats:
        vc = fmt.get('vcodec', 'none')
        ac = fmt.get('acodec', 'none')
        if vc != 'none' and ac != 'none':
            video_formats.append({
                'id': fmt['format_id'],
                'resolution': f"{fmt.get('width', '?')}x{fmt.get('height', '?')}",
                'fps': fmt.get('fps}): fmt.get('fps') or 0,
                'filesize': _human_size(fmt.get('filesize')),
                'tbr': f"{fmt.get('tbr', 0):.0f}k",
                'vcodec': vc,
                'note': f"{fmt.get('format_note', '')} (含音频)",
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
        return f"{h}:{m:}:{s}"}"
    return f"{m}:{s:02d}"
```

### 2.2 `backend/api/parse.py` — 解析路由

```python
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from core.extractor import extract_video_info

router = APIRouter()


class ParseRequest(BaseModel):
    url: str


class ParseResponse(BaseModel):
    id: str
    title: str
    description: str = ''
    duration: str = ''
    duration_seconds: int | None = None
    thumbnail: str | None = None
    webpage_url: str = ''
    uploader: str = ''
    upload_date: str = ''
    view_count: int | None = None
    like_count: int | None = None
    video_formats: list = []
    audio_formats: list = []
    subtitles: list = []


@router.post('/parse', response_model=ParseResponse)
async def parse_url(request: ParseRequest):
    if not request.url.strip():
        raise HTTPException(status_code=400, detail='URL 不能为空')
    try:
        return extract_video_info(request.url)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'服务器内部错误: {str(e) -')
```

### 2.3 注册到 `main.py`

在 `backend/main.py` 添加：

```python
from api.parse import router as parse_router
app.include_router(parse_router, prefix='/api/v1')
```

---

## 三、前端实现

### 3.1 `src/lib/api.ts` — 新增 API 封装层

```typescript
const API_BASE = '/api/v1'
async function handleResponse(res: Response) {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: '请求失败' }))
    throw new Error(err.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

export const api = {
  async parseUrl(url: string): Promise<ParseResponse> {
    const res = await fetch(`${API_BASE}/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    })
    return handleResponse(res)
  },
}

export interface ParseResponse {
  id: string
  title: string
  description: string
  duration: string
  duration_seconds: number | null
  thumbnail: string | null
  webpage_url: string
  uploader: string
  upload_date: string
  view_count: number | null
  like_count: number | null
  video_formats: VideoFormatDto[]
  audio_formats: AudioFormatDto[]
  subtitles: string[]
}

interface VideoFormatDtoDto {
  id: string; resolution: string; fps: number
  filesize: string; tbr: string; vcodec: string; note: string
}

interface AudioFormatDtoDto {
  id: string; bitrate: string; filesize: string
  acodec: string; note: string
}
```

### 3.2 修改 `src/types/index.ts` — 新增类型

```typescript
export interface VideoInfo {
  id: string
  durationSeconds: number | null
  thumbnail: string | null
  webpageUrl: string
  uploader: string
  uploadDate: string
  viewCount: number | null
  likeCount: number | null
  subtitles: string[]
}
```

### 3.3 修改 `src/store/downloadStore.ts` — 增加状态

在 ` DownloadStore` 接口中新增：

```typescript
interface DownloadStore {
  // 保留现有字段...
  currentUrl: string
  inputUrl: string
  selectedVideo: string | null
  selectedAudio: string | null
  config: DownloadConfig

  // [新增]
  videoInfo: VideoInfo | null
  videoFormats: VideoFormat[]
  audioFormats: AudioFormat[]
  isParsing: boolean
  parseError: string | null

  setVideoInfo: (info: VideoInfo, vf: VideoFormat[], af: AudioFormat[]) => void
  setParsing: (p: boolean) => void
  setParseError: (e: string | null) => void
}
```

`initialState` 增加 `videoInfo: null`, `videoFormats: []`, `audioFormats: []`, `isParsing: false`, `parseError: null`。

### 3.4) 修改 `src/pages/Home.tsx` — 绑定解析 API

```typescript
const handleSearch = useCallback(async (url: string) => {
  if (!url.trim()) return
  setInputUrl(url); setParsing(true); setParseError(null)
  try {
    const result = await api.parseUrl(url)
    setVideoInfo(
      { id: result.id, title: result.title, description: result.description,
        duration: result.duration, durationSeconds: result.duration_seconds,
        thumbnail: result.thumbnail, webpageUrl: result.webpage_url,
        uploader: result.uploader, uploadDate: result.upload_date,
        viewCount: result.view_count, likeCount: result.like_count,
        subtitles: result.subtitles },
      result.video_formats.map(f => ({ ...f })),
      result.audio_formats.map(f => ({ ...f })),
    )
    navigate('/download')
  } catch (err) {
    setParseError(err instanceof Error ? err.message : '解析失败')
  } finally {
    setParsing(false)
  }
}, [])
```

### 3.5 修改 `src/pages/Download.tsx` — 数据源切换

所有 `mockVideoInfo` / `mockVideoFormats` / `mockAudioFormats` 替换为 `videoInfo` / `videoFormats` / `audioFormats`。`videoInfo` 为 null 时提示"请先输入视频链接。

---

## 四、验证清单

- [ ] `curl -X POST http://localhost:8000/api/v1/parse -H "Content-Type: application/json" -d '{"url":"https://www.youtube.com/watch?v=dQw4w9WgXcQ"}'` 返回 video_formats
- [ ] 前端输入 URL 后展示真实视频信息
- [ ] 解析失败显示错误提示

## 五、改动文件汇总

| 文件 | 操作 |
|------|------|
| `backend/core/extractor.py` | 新增 |
| `backend/api/parse.py` | 新增 |
| `backend/main.py` | 修改 |
| `src/lib/api.ts` | 新增 |
| `src/types/index.ts` | 修改 |
| `src/store/downloadStore.ts` | 修改 |
| `src/pages/Home.tsx` | 修改 |
| `src/pages/Download.tsx` | 修改 |
| `src/components/UrlInput.tsx` | 修改 |