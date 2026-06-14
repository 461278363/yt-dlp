# yt-dlp Web

本项目是一个本地自用的 `yt-dlp` Web 界面，前端使用 React + Vite，后端使用 FastAPI，目标是让常见的视频解析和下载流程在浏览器里完成。

## 项目结构

- `src/`: React 前端，负责链接解析、格式选择、下载状态和历史记录展示
- `backend/`: FastAPI 后端，负责配置管理、yt-dlp 调用、任务队列和历史记录
- `../yt-dlp-master/`: 上游 yt-dlp 源码参考目录，不是当前 Web 后端的运行时依赖

## 本地启动

推荐直接从仓库根目录运行：

```bash
./start.command
```

脚本会：

- 复用 `backend/.venv`
- 仅在依赖缺失时安装后端依赖
- 在 `node_modules` 缺失时安装前端依赖
- 检查 `8000` 和 `5173` 端口是否空闲

也可以手动启动：

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python main.py
```

```bash
cd ..
npm install
npm run dev
```

## 配置与数据

- 配置文件: `backend/data/settings.json`
- 下载历史数据库: `backend/data/history.db`
- 输出目录在保存设置时会自动规范为绝对路径，避免生成错误的 `~` 子目录
- `max_concurrent_downloads` 会在下次重启应用后生效

## 运行要求

- Python 3
- Node.js 18+
- `ffmpeg` 建议安装，否则音频提取、封装转换、字幕/缩略图后处理会受限
