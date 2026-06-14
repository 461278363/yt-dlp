# Step 3：下载历史记录持久化

> **优先级**: P1（体验提升）
> **前置依赖**: Step 2（下载功能就绪）
> **预期工时**: 0.5 天
> **目标**: 将下载记录持久化到 SQLite 数据库，前端历史列表展示真实数据

---

## 一、任务清单

- [ ] 后端: 创建 `db/database.py`（SQLite 初始化）
- [ ] 后端: 创建 `db/models.py`（下载记录 ORM 模型）
- [ ] 后端: 实现 `api/history.py`（GET /api/history, DELETE /api/history）
- [ ] 后端: 在下载完成时自动写入历史记录
- [ ] 前端: 扩充 `lib/api.ts`（历史记录 API）
- [ ] 前端: 修改 `store/downloadStore.ts`（增加历史状态）
- [ ] 前端: 修改 `pages/Home.tsx` + `HistoryList.tsx`（数据源切换）

---

## 二、后端实现

### 2.1 `backend/db/database.py  — 数据库初始化

```python
import os
import sqlite3

DB_DIR = os.path.join(os.path.expanduser('~'), '.yt-dlp-web')
DB_PATH = os.path.join(DB_DIR, 'history.db')


def get_connection():
    os.makedirs(DB_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA journal_mode=WAL')
    return conn


def init_db():
    conn = get_connection()
    conn.execute('''
        CREATE TABLE IF NOT EXISTS download_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            task_id TEXT UNIQUE NOT NULL,
            url TEXT NOT NULL,
            title TEXT,
            file_path TEXT,
            file_size INTEGER,
            duration REAL,
            status TEXT NOT NULL DEFAULT 'success',
            error_message TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            completed_at TEXT
        )
    ''')
    conn.commit()
    conn.close()
```

### 2.2 `backend/db/models.py` — 数据访问层

```python
from .database import get_connection


def insert_record(record: dict):
    conn = get_connection()
    conn.execute('''
        INSERT OR REPLACE INTO download_history
        (task_id, url, title, file_path, file_size, duration, status, error_message)
        VALUES (:task_id, :url, :title, :file_path, :file_size, :duration, :status, :error_message)
    ''', {
        'task_id': record['task_id'],
        'url': record['url'],
        'title': record.get('title'),
        'file_path': record.get('file_path'),
        'file_size': record.get('file_size'),
        'duration': record.get('duration'),
        'status': record.get('status', 'success'),
        'error_message': record.get('error_message'),
    })
    conn.commit()
    conn.close()


def get_history(limit: int = 50, offset: int = 0) -> list:
    conn = get_connection()
    rows = conn.execute('''
        SELECT * FROM download_history
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
    ''', (limit, offset)).fetchall()
    conn.close()
    return [dict(row) for row in rows]


def delete_record(record_id: int):
    conn = get_connection()
    conn.execute('DELETE FROM download_history WHERE id = ?', (record_id,))
    conn.commit())
    conn.close()
```

### 2.3 `backend/api/history.py` — 历史记录路由

```python
from fastapi import APIRouter, HTTPException
from datetime import datetime
from db import database
from db import models

router = APIRouter()


@router.get('/history')
async def get_history(limit: int = 50, offset: int = 0):
    """获取下载历史"""
    records = models.get_history(limit, offset)
    # 格式化输出
    return {
        'records': [{
            'id': r['id'],
            'title': r['title'],
            'url': r['url'],
            'file_path': r['file_path'],
            'file_size': r['file_size'],
            'duration': _fmt_duration(r['duration']),
            'status': r['status'],
            'downloaded_at': r['created_at'],
        } for r in records],
        'total': len(records),
    }


@router.delete('/history/{record_id}')
async def delete_history(record_id: int):
    """删除历史记录"""
    models.delete_record(record_id)
    return {'status': 'deleted'}


def _fmt_duration(seconds):
    if not seconds:
        return '--:--'
    seconds = int(float(seconds))
    h, r = divmod(seconds, 3600)
    m, s = divmod(r, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"
```

### 2.4 下载完成后自动写入历史

修改 `backend/core/downloader.py` 中 `_run_download` 方法，在下载完成后：

```python
from db.models import insert_record

# 在下载完成（或失败）后：
if task_id in download_tasks:
    task = download_tasks[task_id]
    insert_record({
        'task_id': task_id,
        'url': url,
        'title': task.get('title', ''),
        'file_path': task.get('filename', ''),
        'file_size': None,  # 可从 hook 中获取
        'duration': None,   # 可从视频信息中获取
        'status': 'success' if task['status'] == 'completed' else 'failed',
        'error_message': task.get('error'),
    })
```

同时需要 `Database`) 在 FastAPI 启动时初始化。在 `backend/main.py` 添加：

```python
from db.database import init_db
init_db()
```

### 2.5 注册路由

在 `backend/main.py` 添加：

```python
from api.history import router as history_router
app.include_router(history_router, prefix='/api/v1')
```

---

## 三、前端实现

### 3.1 扩充 `src/lib/api.ts` — 历史记录 API

```typescript
// 在 api 对象中追加

/** 获取下载历史 */
async getHistory(params?: { limit?: number; offset?: number }): Promise<{
  records: HistoryRecord[]
  total: number
}> {
  const query = new URLSearchParams()
  if (params?.limit) query.set('limit', String(params.limit))
  if (params?.offset) query.set('offset', String(params.offset))
  const res = await fetch(`${API_BASE}/history?${query}`)
  return handleResponse(res)
},

/** 删除历史记录 */
async deleteHistory(recordId: number): Promise<void> {
  const res = await fetch(`${API_BASE}/history/${recordId}`, { method: 'DELETE' })
  return handleResponse(res)
},
```

### 3.2 修改 `src/types/index.ts` — 增加历史类型

```typescript
export interface HistoryRecord {
  id: number
  title: string
  url: string
  file_path: string
  file_size: number | null
  duration: string
  status: 'success' | 'failed'
  downloaded_at: string
}
```

### 3.3 修改 `src/store/downloadStore.ts` — 增加历史状态

```typescript
interface DownloadStore {
  // ...保留现有

  // [新增] 历史记录
  history: HistoryRecord[]
  historyLoading: boolean
  historyError: string | null

  // [新增] 操作
  setHistory: (records: HistoryRecord[]) => void
  setHistoryLoading: (loading: boolean) => void
  setHistoryError: (error: string | null) => void
}
```

### 3.4 修改 `src/pages/Home.tsx` — 页面加载时获取历史

```typescript
import { useEffect } from 'react'
import { api } from '../lib/api'
import { useDownloadStore } from '../store/downloadStore'

function Home() {
  const { history, setHistory, setHistoryLoading, historyLoading } = useDownloadStore()

  useEffect(() => {
    setHistoryLoading(true)
    api.getHistory()
      .then((data) => setHistory(data.records))
      .catch((err) => console.error('获取历史失败:', err))
      .finally(() => setHistoryLoading(false))
  }, [])
})
```

### 3.5 修改 `src/components/HistoryList.tsx` — 数据源切换

```typescript
// 替换原有 mockHistory 为 store.history
const { history, historyLoading } = useDownloadStore()

// 状态处理：
if (historyLoading) return <加载骨架 />
if (history.length === 0) return <空状态 />
return <历史列表 />
```

---

## 四、验证清单

- [ ] 启动后端后自动创建 `~/.yt-dlp-web/history.db`
- [ ] 下载完成后，`GET /api/v1/history` 返回记录
- [ ] 前端首页展示真实历史记录列表
- [ ] 点击历史记录项回填 URL
- [ ] 删除操作正常

## 五、改动文件汇总

| 文件 | 操作 |
|------|------|
| `backend/db/database.py` | 新增 |
| `backend/db/models.py` | 新增 |
| `backend/api/history.py` | 新增 |
| `backend/core/downloader.py` | 修改（写入历史） |
| `backend/main.py` | 修改（init_db + 注册路由） |
| `src/lib/api.ts` | 修改（新增历史 API） |
| `src/types/index.ts` | 修改（HistoryRecord） |
| `src/store/downloadStore.ts` | 修改（新增历史状态） |
| `src/pages/Home.tsx` | 修改（加载历史） |
| `src/components/HistoryList.tsx` | 修改（数据源切换） |