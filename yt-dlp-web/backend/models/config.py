import os

from pydantic import BaseModel, ConfigDict, Field, field_validator


DEFAULT_FILENAME_TEMPLATE = '%(title)s-%(id)s.%(ext)s'


def default_output_dir() -> str:
    return os.path.abspath(os.path.expanduser('~/Desktop/yt-dlp/downloads'))


class AppConfig(BaseModel):
    model_config = ConfigDict(extra='ignore')

    default_output_dir: str = Field(default_factory=default_output_dir)
    default_filename_template: str = DEFAULT_FILENAME_TEMPLATE
    max_concurrent_downloads: int = Field(default=3, ge=1, le=10)
    proxy: str | None = None
    cookies_from_browser: str | None = None

    @field_validator('default_output_dir', mode='before')
    @classmethod
    def validate_output_dir(cls, value: str | None) -> str:
        if not value:
            return default_output_dir()
        return os.path.abspath(os.path.expanduser(str(value).strip()))

    @field_validator('default_filename_template', mode='before')
    @classmethod
    def validate_filename_template(cls, value: str | None) -> str:
        text = str(value).strip() if value else ''
        return text or DEFAULT_FILENAME_TEMPLATE

    @field_validator('proxy', 'cookies_from_browser', mode='before')
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        text = str(value).strip()
        return text or None
