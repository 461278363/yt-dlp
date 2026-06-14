import json
import os
from pathlib import Path

from models.config import AppConfig


BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / 'data'
CONFIG_PATH = DATA_DIR / 'settings.json'


def normalize_output_path(path: str) -> str:
    return os.path.abspath(os.path.expanduser(path))


def load_app_config() -> AppConfig:
    if CONFIG_PATH.exists():
        with CONFIG_PATH.open(encoding='utf-8') as f:
            return AppConfig.model_validate(json.load(f))
    return AppConfig()


def save_app_config(config: AppConfig) -> AppConfig:
    normalized = AppConfig.model_validate(config.model_dump())
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with CONFIG_PATH.open('w', encoding='utf-8') as f:
        json.dump(normalized.model_dump(), f, indent=2)
    return normalized


def load_cookies_option(config: AppConfig | None = None) -> tuple[str, ...] | None:
    settings = config or load_app_config()
    if settings.cookies_from_browser:
        return (settings.cookies_from_browser,)
    return None


def load_proxy_option(config: AppConfig | None = None) -> dict[str, str]:
    settings = config or load_app_config()
    if settings.proxy:
        return {'proxy': settings.proxy}
    return {}
