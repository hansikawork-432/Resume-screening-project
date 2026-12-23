import os
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Generator


BACKEND_ROOT = Path(__file__).resolve().parents[1]


def database_path() -> Path:
    configured_path = os.environ.get("CAREERLENS_DB_PATH")
    return Path(configured_path) if configured_path else BACKEND_ROOT / "data" / "careerlens.sqlite3"


def storage_root() -> Path:
    configured_path = os.environ.get("CAREERLENS_STORAGE_PATH")
    return Path(configured_path) if configured_path else BACKEND_ROOT / "data" / "uploads"


def connect_database() -> sqlite3.Connection:
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=30, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 30000")
    return connection


def get_database() -> Generator[sqlite3.Connection, None, None]:
    connection = connect_database()
    try:
        yield connection
    finally:
        connection.close()


def initialize_database() -> None:
    with closing(connect_database()) as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT NOT NULL COLLATE NOCASE UNIQUE,
                full_name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                phone TEXT NOT NULL DEFAULT '',
                location TEXT NOT NULL DEFAULT '',
                preferred_field TEXT NOT NULL DEFAULT '',
                profile_photo_name TEXT,
                settings_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS resumes (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                original_filename TEXT NOT NULL,
                stored_filename TEXT,
                media_type TEXT,
                source TEXT NOT NULL CHECK (source IN ('upload', 'builder')),
                resume_json TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS analysis_reports (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                resume_id TEXT REFERENCES resumes(id) ON DELETE SET NULL,
                job_description TEXT NOT NULL,
                score REAL NOT NULL,
                experience_years INTEGER NOT NULL,
                matched_keywords_json TEXT NOT NULL,
                missing_keywords_json TEXT NOT NULL,
                resume_preview TEXT NOT NULL,
                scoring_method TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_resumes_user_created
                ON resumes(user_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_reports_user_created
                ON analysis_reports(user_id, created_at DESC);
            """
        )


def row_to_dict(row: sqlite3.Row | None) -> dict | None:
    return dict(row) if row is not None else None
