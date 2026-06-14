# yt-dlp Web 前后端对接 — 执行文档索引

> 本索引文档将完整的对接流程拆分为 6 个独立执行步骤，每步可单独提交给大模型执行。
> 请按编号**依次**执行，每一步都建立在前一步的基础上。

---

## 执行顺序

| 步骤 | 文档 | 内容 | 涉及文件 | 预估 |
|------|------|------|---------|------|
| **0** | [step-0-backend-skeleton.md](./step-0-backend-skeleton.md) | 项目初始化 + 后端骨架搭建 | backend/ 目录、main.py、api/download.py、core/downloader.py | 0.5 天 |
| **1** | [step-1-parse-api.md](./step-1-parse-api.md) | URL 解析 API + 前端 API 封装 | backend/core/extractor.py, api/parse.py, frontend/lib/api.ts, store/types | 1 天 |
| **2** | [step-2-download-sse.mdDIFF] | 真实下载 + SSE 进度推送 + DownloadConfig 重写 | DownloadConfig.tsx, api/download.py, SSE endpoint, models | 1 天 |
| 2 | [step-2-download-sse.md](./step-2-download-sse.md) | 真实下载 + SSE 进度推送 + DownloadConfig 重写 | backend/api/download.py, SSE endpoint, DownloadConfig.tsx | 1 天 |
| **3** | [step-3-history.md](./step-3-history.md) | 下载历史记录持久化 | backend/db/, backend/api/history.py, HistoryList.tsx, store | 0.5 天 |
| **4** | [step-4-ux-optimize.md](./step-4-ux-optimize.md) | 格式选择优化 + 加载/错误状态 + 设置页面 | FormatPanels*, store, Empty.tsx, Settings.tsx | 1 天 |
| **5** | [step-5-advanced.md](./step-5-advanced.md) | 多任务队列 + 后处理集成 + TypeScript strict | DownloadQueue, postprocessors, tsconfig | 1 天 |

---

## 前置条件

执行任何步骤前，请确保：

1. **yt-dlp 源码已就绪**: `/Users/obaby/Desktop/yt-dlp/yt-dlp-master/`
2. **前端项目已就绪**: `/Users/obaby/Desktop/yt-dlp/yt-dlp-web/`
3. **Python 3.10+ 环境**: `python3 --version` 确认版本
4. **Node.js 18+ 环境**: `node --version` 确认版本

## 参考文档

- [完整对接规划（含所有技术细节）](./integration-plan.md)
- [yt-dlp 后端调查报告](../yt-dlp-master/report.md)
- [yt-dlp Web 前端调查报告](./report-web.md)

## 关键文件路径速查

| 文件 | 路径 |
|------|------|
| 前端类型定义 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/types/index.ts` |
| 前端 Store | `/Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/store/downloadStore.ts` |
| 前端 Mock 数据 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/data/mockData.ts` |
| 前端 API 封装 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-web/src/lib/api.ts` (待创建) |
| yt-dlp API 文档 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-master/yt_dlp/YoutubeDL.py` |
| yt-dlp CLI 入口 | `/Users/obaby/Desktop/yt-dlp/yt-dlp-master/yt_dlp/__init__.py` |