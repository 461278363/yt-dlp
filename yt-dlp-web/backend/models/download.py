from typing import Literal

from pydantic import BaseModel, Field

from .config import DEFAULT_FILENAME_TEMPLATE, default_output_dir


DownloadTaskState = Literal[
    'waiting',
    'preparing',
    'downloading',
    'post_processing',
    'completed',
    'error',
    'cancelled',
]


class DownloadRequest(BaseModel):
    url: str
    video_format_id: str = 'bestvideo+bestaudio'
    output_dir: str = Field(default_factory=default_output_dir)
    filename_template: str = DEFAULT_FILENAME_TEMPLATE
    audio_only: bool = False
    audio_format: str = 'mp3'
    subtitle_enabled: bool = False
    subtitle_languages: list[str] = Field(default_factory=list)
    thumbnail_enabled: bool = False
    output_format: str = 'mp4'


class PostProcessorConfig(BaseModel):
    audio_only: bool = False
    audio_format: str = 'mp3'
    output_format: str = 'mp4'
    subtitle_enabled: bool = False
    subtitle_languages: list[str] = Field(default_factory=list)
    thumbnail_enabled: bool = False


class DownloadResponse(BaseModel):
    task_id: str
    status: Literal['waiting'] = 'waiting'


class TaskStatus(BaseModel):
    id: str
    url: str
    status: DownloadTaskState
    progress: float = 0
    speed: float | None = None
    eta: float | None = None
    filename: str | None = None
    error: str | None = None
