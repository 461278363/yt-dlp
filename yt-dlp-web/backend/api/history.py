from fastapi import APIRouter, HTTPException
from db import models

router = APIRouter()


@router.get('/history')
async def get_history(limit: int = 50, offset: int = 0):
    records = models.get_history(limit, offset)
    return {
        'records': [{
            'id': r['id'],
            'title': r['title'],
            'url': r['url'],
            'file_path': r['file_path'],
            'file_size': r['file_size'],
            'duration': _fmt_duration(r['duration']),
            'thumbnail': r.get('thumbnail'),
            'status': r['status'],
            'downloaded_at': r['created_at'],
        } for r in records],
        'total': len(records),
    }


@router.delete('/history/{record_id}')
async def delete_history(record_id: int):
    models.delete_record(record_id)
    return {'status': 'deleted'}


@router.delete('/history')
async def clear_all_history():
    models.clear_history()
    return {'status': 'cleared'}


def _fmt_duration(seconds):
    if not seconds:
        return '--:--'
    seconds = int(float(seconds))
    h, r = divmod(seconds, 3600)
    m, s = divmod(r, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"