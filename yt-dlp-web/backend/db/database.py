import os
import sqlite3

# 数据库存储在项目目录下的 data 文件夹中
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_DIR = os.path.join(BASE_DIR, 'data')
DB_PATH = os.path.join(DB_DIR, 'history.db')


def get_connection():
    os.makedirs(DB_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA journal_mode=WAL')
    return conn


def init_db():
    conn = get_connection()
    conn.execute('''
        CREATE TABLE IF NOT EXISTS download_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            task_id TEXT UNIQUE NOT NULL,
            url TEXT NOT NULL,
            title TEXT,
            file_path TEXT,
            file_size INTEGER,
            duration REAL,
            thumbnail TEXT,
            status TEXT NOT NULL DEFAULT 'success',
            error_message TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            completed_at TEXT
        )
    ''')
    try:
        conn.execute('ALTER TABLE download_history ADD COLUMN thumbnail TEXT')
    except Exception:
        pass
    conn.commit()
    conn.close()