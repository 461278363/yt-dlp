from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.parse import router as parse_router
from api.download import router as download_router
from api.history import router as history_router
from api.config import router as config_router
from core.settings import load_app_config
from db.database import init_db
from core.downloader import queue

init_db()


@asynccontextmanager
async def lifespan(_: FastAPI):
    config = load_app_config()
    await queue.start_worker(config.max_concurrent_downloads)
    yield


app = FastAPI(
    title="yt-dlp Web API",
    description="yt-dlp 视频下载工具的 Web 后端",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:4173",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(parse_router, prefix='/api/v1')
app.include_router(download_router, prefix='/api/v1')
app.include_router(history_router, prefix='/api/v1')
app.include_router(config_router, prefix='/api/v1')


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "version": "0.1.0"}


if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=False)
