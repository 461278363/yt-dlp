# Step 4：格式选择优化 + 加载/错误状态 + 设置页面

> **优先级**: P1（体验提升）
> **前置依赖**: Step 1（解析 API）、Step 2（下载 API）
> **预期工时**: 1 天
> **目标**: 优化格式显示、完善加载/错误/空状态 UI、实现设置页面

---

## 一、任务清单

- [ ] 格式选择优化（混合格式、排序、最佳默认选中）
- [ ] 全局 loading/error/skeleton 组件
- [ ] 修改各页面/组件加载态和错误态
- [ ] 设置页面实现（代理、默认路径、自动清理等）
- [ ] 后端实现 `api/config.py`（配置存储/读取）

---

## 二、格式选择优化

### 2.1 前端 `types/index.ts` — 扩展格式类型

```typescript
export interface VideoFormat {
  id: string
  resolution: string
  fps: number
  filesize: string
  tbr: string
  vcodec: string
  note: string
  hasAudio?: boolean       // [新增] 是否已包含音频
  protocol?: string        // [新增] 协议类型
  height?: number          // [新增] 用于排序
}
```

### 2.2 格式面板按质量排序

在 `VideoFormatPanel.tsx` 中对格式排序：

```typescript
// 按分辨率从高到低排序
const sortedFormats = [...videoFormats].sort((a, b) => {
  const hA = parseInt(a.resolution.split('x')[1]) || 0
  const hB = parseInt(b.resolution.split('x')[1]) || 0
  return hB - hA
})

// 自动选中最佳格式（第一个，即最高分辨率）
useEffect(() => {
  if (sortedFormats.length > 0 && !selectedVideo) {
    setSelectedVideo(sortedFormats[0].id)
  }
}, [sortedFormats.length])
```

### 黄色标注混合格式（含音频）

在格式列表中，对有 `hasAudio` 标记的格式显示"包含音频"标签，帮助用户判断是否需要同时选择音频格式。

### 2.3 文件大小警告

在格式面板中，对文件大小超过 1GB 的格式显示警告提示：

```typescript
const isLargeFile = (size: string) => {
  const match = size.match(/^(\d+\.?\d*)\s*(GiB|MiB)/)
  if (!match) return false
  const num = parseFloat(match[1])
  const unit = match[2]
  return unit === 'GiB' || (unit === 'MiB' && num > 1024)
}
```

---

## 三、加载/错误/空状态

### 3.1 更新 `src/components/Empty.tsx` — 支持更多场景

增加 props 以适配不同空状态：

```typescript
interface EmptyProps {
  type?: 'no-url' | 'no-history' | 'no-formats' | 'no-results' | 'error'
  message?: string
  action?: { label: string; onClick: () => void }
}
```

场景映射：
- 直接访问 `/download` 且无 videoInfo → `no-url`（提示"请先输入视频链接"）
- 首页无历史记录 → `no-history`（提示"暂无下载记录"）
- 视频无可用格式 → `no-formats`（提示"该视频暂无可用格式"）
- 解析失败 → `error`（显示错误信息 + 重试按钮）

### 3.2 加载骨架屏

在组件中添加 loading 状态的骨架屏渲染：

```typescript
// 使用 Pulse 动画的占位元素
function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse bg-gray-200 dark:bg-gray-700 rounded ${className ?? ''}`}
    />
  )
}

// VideoFormatPanel 加载态
function LoadingFormats() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 p-3">
          <Skeleton className="w-4 h-4 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-48" />
          </div>
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  )
}
```

### 3.3 错误 Toast

在所有涉及 API 调用的地方统一添加错误提示逻辑。不需要额外库，用 CSS 实现的 Toast：

```typescript
// 在全局 App.tsx 或每个页面中
function ErrorToast({ message, message: string, onDismiss: () => void }) {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false)
      onDismiss()
    }, 5000)
    return () => clearTimeout(timer)
  }, [])

  if (!visible) return null

  return (
    <div className="fixed top-4 right-4 z-50 bg-red-500 text-white px-4 py-3 rounded-lg shadow-lg animate-slide-up">
      <div className="flex items-center gap-2">
        <span>⚠</span>
        <span>{message}</span>
        <button onClick={() => { setVisible(false); onDismiss() }}>✕</button>
      </div>
    </div>
  )
}
```

### 3.4 修改各组件覆盖所有状态

| 组件 | loading | error | empty | data |
|------|---------|-------|-------|------|
| Home 页面头 | — | 解析错误提示 | — | 搜索框 |
| UrlInput | 解析中禁用 | 红色错误文字 | — | 正常 |
| VideoFormatPanel | 骨架屏 | "格式加载失败" | "无可用格式" | 格式列表 |
| AudioFormatPanel | 骨架屏 | "格式加载失败" | "无可用音频" | 格式列表 |
| DownloadConfig | 按钮禁用 | 错误 Toast | — | 下载按钮 |
| HistoryList | 骨架屏 | "加载失败" | "暂无记录" | 历史列表 |

---

## 四、设置页面

### 4.1 后端配置存储

创建 `backend/api/config.py`：

```python
import json
import os
from fastapi import APIRouter
from pydantic import BaseModel

CONFIG_DIR = os.path.join(os.path.expanduser('~'), '.yt-dlp-web')
CONFIG_PATH = os.path.join(CONFIG_DIR, 'settings.json')

router = APIRouter()


class AppConfig(BaseModel):
    default_output_dir: str = '~/Downloads/yt-dlp'
    default_filename_template: str = '%(title)s-%(id)s.%(ext)s'
    max_concurrent_downloads: int = 3
    proxy: str | None = None
    auto_cleanup_days: int = 0  # 0 = 不自动清理


def _load_config() -> dict:
    if os.path.exists(CONFIG_PATH):
        with open(CONFIG_PATH) as f:
            return json.load(f)
    return {}


def _save_config(config: dict):
    os.makedirs(CONFIG_DIR, exist_ok=True)
    with open(CONFIG_PATH, 'w') as f:
        json.dump(config, f, indent=2)


@router.get('/config')
async def get_config():
    data = _load_config()
    return AppConfig(**data).model_dump()


@router.post('/config')
async def update_config(config: AppConfig):
    _save_config(config.model_dump())
    return {'status': 'saved'}
```

### 4.2 前端设置页面

创建 `src/pages/Settings.tsx`：

```typescript
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

interface SettingsForm {
  defaultOutputDir: string
  defaultFilenameTemplate: string
  maxConcurrentDownloads: number
  proxy: string
  autoCleanupDays: number
}

export function Settings() {
  const [form, setForm] = useState<SettingsForm>({
    defaultOutputDir: '~/Downloads/yt-dlp',
    defaultFilenameTemplate: '%(title)s-%(id)s.%(ext)s',
    maxConcurrentDownloads: 3,
    proxy: '',
    autoCleanupDays: 0,
  })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    api.getConfig().then(setForm).catch(console.error)
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      await api.saveConfig(form)
      setMessage('设置已保存')
    } catch {
      setMessage('保存失败')
    } finally {
      setSaving(false)
      setTimeout(() => setMessage(null), 3000)
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold">设置</h1>

      {/* 默认输出目录 */}
      <div>
        <label>默认输出目录</label>
        <input value={form.defaultOutputDir} onChange={e => setForm({ ...form, defaultOutputDir: e.target.value })} />
      </div>

      {/* 默认文件名模板 */}
      <div>
        <label>默认文件名模板</label>
        <input value={form.defaultFilenameTemplate} onChange={e => setForm({ ...form, defaultFilenameTemplate: e.target.value })} />
      </div>

      {/* 最大并发下载数 */}
      <div>
        <label>最大并发下载数</label>
        <input type="number" min={1} max={10} value={form.maxConcurrentDownloads} onChange={e => setForm({ ...form, maxConcurrentDownloads: parseInt(e.target.value) })} />
      </div>

      {/* 代理设置 */}
      <div>
        <label>HTTP 代理 (可选)</label>
        <input placeholder="http://127.0.0.1:7890" value={form.proxy} onChange={e => setForm({ ...form, proxy: e.target.value })} />
      </div>

      <button onClick={handleSave} disabled={saving}>
        {saving ? '保存中...' : '保存设置'}
      </button>
      {message && <p className="text-green-500">{message}</p>}
    </div>
  )
}
```

### 4.3 前端 `lib/api.ts` — 设置 API

```typescript
async getConfig(): Promise<SettingsForm> {
  const res = await fetch(`${API_BASE}/config`)
  return handleResponse(res)
},

async saveConfig(config: SettingsForm): Promise<void> {
  const res = await fetch(`${API_BASE}/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  })
  return handleResponse(res)
},
```

### 4.4 修改 `App.tsx` — 注册 /settings 路由

```typescript
import { Settings } from './pages/Settings'

// 在路由中添加
<Route path="/settings" element={<Settings />} />
```

---

## 五、验证清单

- [ ] 格式面板按分辨率从高到低排序
- [ ] 首次加载自动选中最佳格式
- [ ] 混合格式标记"含音频"标签
- [ ] 无格式时显示空状态
- [ ] 加载中显示骨架屏
- [ ] 错误时显示 Toast 提示
- [ ] 设置页面可正常保存/加载配置
- [ ] 配置持久化到 `~/.yt-dlp-web/settings.json`

## 六、改动文件汇总

| 文件 | 操作 |
|------|------|
| `src/types/index.ts` | 修改（VideoFormat 扩展） |
| `src/components/VideoFormatPanel.tsx` | 修改（排序+默认选中） |
| `src/components/Empty.tsx` | 修改（排序+默认选中） |
| `src/components/Empty.tsx` | 修改（多场景支持） |
| `src/pages/Settings.tsx` | 新增 |
| `src/App.tsx` | 修改（注册 /settings 路由） |
| `src/lib/api.ts` | 修改（设置 API） |
| `backend/api/config.py` | 新增 |
| `backend/main.py` | 修改（注册路由） |