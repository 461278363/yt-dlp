# Step 0：项目初始化与后端骨架搭建

> **优先级**: P0（前提步骤）
> **前置依赖**: 无
> **预期工时**: 0.5 天
> **目标**: 创建 backend/ 目录结构，搭建 FastAPI 应用骨架，确保前后端可通信

---

## 一、任务清单

- [ ] 创建 backend/ 目录结构
- [ ] 编写 requirements.txt
- [ ] 搭建 FastAPI 主应用（main.py）
- [ ] 配置 CORS 中间件
- [ ] 创建 backend/api 和 backend/core 子模块
- [ ] 安装依赖并验证服务启动
- [ ] 配置前端 Vite 代理

---

## 二、具体实现

### 2.1 创建目录结构

在 `yt-dlp-web/` 下创建：

```
backend/
├── __init__.py
├── main.py                  # FastAPI 入口
├── requirements.txt         # Python 依赖
├── api/
│   ├── __init__.py
│   ├── parse.py             # （后续实现）
│   ├── download.py          # （后续实现）
│   └── history.py           # （后续实现）
└── core/
    ├── __init__.py
    ├── extractor.py          # （后续实现）
    └── downloader.py         # （后续实现）
```

所有 `__init__.py` 可以为空文件。

### 2.2 `backend/requirements.txt`

```
fastapi>=0.115.0
uvicorn>=0.34.0
yt-dlp>=2026.03.17
pydantic>=2.0
```

### 2.3 `backend/main.py` — FastAPI 骨架

```python
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="yt-dlp Web API",
    description="yt-dlp 视频下载工具的 Web 后端",
    version="0.1.0",
)

# CORS — 允许开发前端跨域访问
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",   # Vite 开发服务器
        "http://localhost:4173",   # Vite 预览
        "http://127.0.0.1:5173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health_check():
    """健康检查端点"""
    return {"status": "ok", "version": "0.1.0"}


if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
```

### 2.4 验证启动

```bash
cd /Users/obaby/Desktop/yt-dlp/yt-dlp-web/backend
pip install -r requirements.txt
python main.py
# 浏览器访问 http://localhost:8000/api/health → {"status":"ok"}
# 浏览器访问 http://localhost:8000/docs → Swagger UI
```

### 2.5 前端 Vite 代理配置

修改 `vite.config.ts`，添加 `/api` 反向代理：

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [
  react(),
    tsconfigPaths(),
    ...(process.env.NODE_ENV === 'production'
      ? [(await import('vite-plugin-trae-solo-badge')).default()]
      : []),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
    },
  },
  build: {
    sourcemap: 'hidden',
  },
})
```

---

## 三、验证清单

- [ ] `backend/main.py` 服务正常启动（无报错）
- [ ] `curl http://localhost:8000/api/health` 返回 `{"status":"ok"}`
- [ ] `http://localhost:8000/docs` 可访问 Swagger 文档
- [ ] 前端 `npm run dev` 正常启动
- [ ] 前端访问 `/api/health` 时正确代理到后端（无 CORS 错误）

---

## 四、常见问题

| 问题 | 解决 |
|------|------|
| `pip install` 报错 | 确认 Python 3.10+ 已安装 (`python3 --version`) |
| 端口被占用 | 修改 `main.py` 中的 `port=8000` 为其他值 |
| CORS 错误 | 确认 `allow_origins` 包含前端地址 |
| Vite 代理不生效 | 确认 `vite.config.ts` 修改后重启 `npm run dev` |