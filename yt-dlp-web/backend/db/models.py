from .database import get_connection


def insert_record(record: dict):
    conn = get_connection()
    conn.execute('''
        INSERT OR REPLACE INTO download_history
        (task_id, url, title, file_path, file_size, duration, thumbnail, status, error_message)
        VALUES (:task_id, :url, :title, :file_path, :file_size, :duration, :thumbnail, :status, :error_message)
    ''', {
        'task_id': record['task_id'],
        'url': record['url'],
        'title': record.get('title'),
        'file_path': record.get('file_path'),
        'file_size': record.get('file_size'),
        'duration': record.get('duration'),
        'thumbnail': record.get('thumbnail'),
        'status': record.get('status', 'success'),
        'error_message': record.get('error_message'),
    })
    conn.commit()
    conn.close()


def get_history(limit: int = 50, offset: int = 0) -> list:
    conn = get_connection()
    rows = conn.execute('''
        SELECT * FROM download_history
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
    ''', (limit, offset)).fetchall()
    conn.close()
    return [dict(row) for row in rows]


def delete_record(record_id: int):
    conn = get_connection()
    conn.execute('DELETE FROM download_history WHERE id = ?', (record_id,))
    conn.commit()
    conn.close()


def clear_history():
    conn = get_connection()
    conn.execute('DELETE FROM download_history')
    conn.commit()
    conn.close()