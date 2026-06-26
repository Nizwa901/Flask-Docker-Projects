import sqlite3
import json
from datetime import datetime

DB_PATH = "chat_history.db"


def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()

    c.execute("""
        CREATE TABLE IF NOT EXISTS sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            pdf_name TEXT,
            created_at TEXT NOT NULL
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id INTEGER NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            sources TEXT,
            pdf_name TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY (session_id) REFERENCES sessions(id)
        )
    """)

    # Migrate: add pdf_name column to messages if it doesn't exist yet
    try:
        c.execute("ALTER TABLE messages ADD COLUMN pdf_name TEXT")
    except Exception:
        pass  # column already exists

    conn.commit()
    conn.close()


def create_session(title="New Chat", pdf_name=None):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute(
        "INSERT INTO sessions (title, pdf_name, created_at) VALUES (?, ?, ?)",
        (title, pdf_name, datetime.now().isoformat())
    )
    session_id = c.lastrowid
    conn.commit()
    conn.close()
    return session_id


def set_session_pdf(session_id, pdf_name):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("UPDATE sessions SET pdf_name=? WHERE id=?", (pdf_name, session_id))
    conn.commit()
    conn.close()


def get_session_pdf(session_id):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT pdf_name FROM sessions WHERE id=?", (session_id,))
    row = c.fetchone()
    conn.close()
    return row[0] if row else None


def rename_session(session_id, title):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("UPDATE sessions SET title=? WHERE id=?", (title, session_id))
    conn.commit()
    conn.close()


def delete_session(session_id):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("DELETE FROM messages WHERE session_id=?", (session_id,))
    c.execute("DELETE FROM sessions WHERE id=?", (session_id,))
    conn.commit()
    conn.close()


def get_all_sessions():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("SELECT id, title, pdf_name, created_at FROM sessions ORDER BY created_at DESC")
    rows = c.fetchall()
    conn.close()
    return [{"id": r[0], "title": r[1], "pdf_name": r[2], "created_at": r[3]} for r in rows]


def save_message(session_id, role, content, sources=None, pdf_name=None):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute(
        "INSERT INTO messages (session_id, role, content, sources, pdf_name, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (session_id, role, content,
         json.dumps(sources) if sources else None,
         pdf_name,
         datetime.now().isoformat())
    )
    conn.commit()
    conn.close()


def get_messages(session_id):
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute(
        "SELECT role, content, sources, pdf_name, created_at FROM messages WHERE session_id=? ORDER BY created_at",
        (session_id,)
    )
    rows = c.fetchall()
    conn.close()
    return [
        {
            "role": r[0],
            "content": r[1],
            "sources": json.loads(r[2]) if r[2] else [],
            "pdf_name": r[3],
            "created_at": r[4]
        }
        for r in rows
    ]