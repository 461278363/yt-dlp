from fastapi import APIRouter

from core.settings import load_app_config, save_app_config
from models.config import AppConfig

router = APIRouter()

@router.get('/config', response_model=AppConfig)
async def get_config():
    return load_app_config()


@router.post('/config', response_model=AppConfig)
async def update_config(config: AppConfig):
    return save_app_config(config)
