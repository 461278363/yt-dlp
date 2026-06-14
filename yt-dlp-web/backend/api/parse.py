from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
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
    preview_url: str = ''
    uploader: str = ''
    upload_date: str = ''
    view_count: int | None = None
    like_count: int | None = None
    video_formats: list = Field(default_factory=list)
    audio_formats: list = Field(default_factory=list)
    subtitles: list = Field(default_factory=list)


@router.post('/parse', response_model=ParseResponse)
async def parse_url(request: ParseRequest):
    if not request.url.strip():
        raise HTTPException(status_code=400, detail='URL 不能为空')
    try:
        return extract_video_info(request.url)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f'服务器内部错误: {str(e)}')
