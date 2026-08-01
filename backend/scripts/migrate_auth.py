"""
migrate_auth.py — SQLite Schema Migration for MFA Authentication
=================================================================
Adds new authentication columns to the existing `users` table and
creates the `verification_sessions` table.

Safe to run multiple times (idempotent) — checks for column/table
existence before making changes.

Usage:
    cd backend
    python scripts/migrate_auth.py
"""

import sqlite3
import sys
import os
from pathlib import Path

# Resolve the database path relative to the backend directory
BACKEND_DIR = Path(__file__).resolve().parent.parent
DB_PATH = BACKEND_DIR / "chimera.db"


def get_existing_columns(cursor: sqlite3.Cursor, table_name: str) -> set[str]:
    """Returns a set of column names for the given table."""
    cursor.execute(f"PRAGMA table_info({table_name})")
    return {row[1] for row in cursor.fetchall()}


def table_exists(cursor: sqlite3.Cursor, table_name: str) -> bool:
    """Checks if a table exists in the database."""
    cursor.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
        (table_name,)
    )
    return cursor.fetchone() is not None


def index_exists(cursor: sqlite3.Cursor, index_name: str) -> bool:
    """Checks if an index exists in the database."""
    cursor.execute(
        "SELECT name FROM sqlite_master WHERE type='index' AND name=?",
        (index_name,)
    )
    return cursor.fetchone() is not None


def migrate(db_path: str):
    """Run the migration."""
    if not os.path.exists(db_path):
        print(f"[migrate] Database not found at {db_path}. Skipping migration.")
        print("[migrate] The tables will be created automatically on first server start.")
        return

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    # Enable WAL mode for safety
    cursor.execute("PRAGMA journal_mode=WAL")
    
    print(f"[migrate] Connected to database: {db_path}")
    
    # ── Step 1: Add new columns to 'users' table ───────────────────────
    if not table_exists(cursor, "users"):
        print("[migrate] 'users' table not found. Skipping column additions.")
    else:
        existing_cols = get_existing_columns(cursor, "users")
        print(f"[migrate] Existing columns in 'users': {sorted(existing_cols)}")
        
        # Define new columns with their SQL definitions and defaults
        new_columns = [
            ("email",              "VARCHAR(255) DEFAULT NULL"),
            ("is_email_verified",  "BOOLEAN DEFAULT 0"),
            ("google_uid",         "VARCHAR(128) DEFAULT NULL"),
            ("phone_number",       "VARCHAR(20) DEFAULT NULL"),
            ("is_phone_verified",  "BOOLEAN DEFAULT 0"),
            ("status",             "VARCHAR(40) DEFAULT 'ACTIVE'"),
            ("plan_tier",          "VARCHAR(20) DEFAULT 'free'"),
            ("custom_rate_limits", "TEXT DEFAULT NULL"),  # JSON stored as TEXT in SQLite
            ("updated_at",         "DATETIME DEFAULT NULL"),  # ORM handles default
        ]
        
        for col_name, col_def in new_columns:
            if col_name in existing_cols:
                print(f"[migrate]   Column '{col_name}' already exists. Skipping.")
            else:
                sql = f"ALTER TABLE users ADD COLUMN {col_name} {col_def}"
                cursor.execute(sql)
                print(f"[migrate]   [OK] Added column '{col_name}'")
        
        # ── Step 2: Grandfather existing users as ACTIVE ───────────────
        cursor.execute("UPDATE users SET status = 'ACTIVE' WHERE status IS NULL")
        affected = cursor.rowcount
        if affected > 0:
            print(f"[migrate]   [OK] Set status='ACTIVE' for {affected} existing user(s)")
        
        # ── Step 3: Create unique indexes ──────────────────────────────
        indexes = [
            ("ix_users_email_unique", "users", "email"),
            ("ix_users_google_uid_unique", "users", "google_uid"),
            ("ix_users_phone_number_unique", "users", "phone_number"),
        ]
        
        for idx_name, tbl, col in indexes:
            if index_exists(cursor, idx_name):
                print(f"[migrate]   Index '{idx_name}' already exists. Skipping.")
            else:
                # Use CREATE UNIQUE INDEX for uniqueness enforcement
                sql = f"CREATE UNIQUE INDEX {idx_name} ON {tbl}({col})"
                cursor.execute(sql)
                print(f"[migrate]   [OK] Created unique index '{idx_name}' on {tbl}.{col}")
    
    # ── Step 4: Create 'verification_sessions' table ───────────────────
    if table_exists(cursor, "verification_sessions"):
        print("[migrate] 'verification_sessions' table already exists. Skipping.")
    else:
        cursor.execute("""
            CREATE TABLE verification_sessions (
                id VARCHAR(32) PRIMARY KEY,
                session_id VARCHAR(20) NOT NULL UNIQUE,
                user_id VARCHAR(32) NOT NULL REFERENCES users(id),
                expires_at DATETIME NOT NULL
            )
        """)
        cursor.execute(
            "CREATE INDEX ix_verification_sessions_session_id ON verification_sessions(session_id)"
        )
        cursor.execute(
            "CREATE INDEX ix_verification_sessions_user_id ON verification_sessions(user_id)"
        )
        print("[migrate]   [OK] Created 'verification_sessions' table with indexes")
    
    # ── Commit and verify ──────────────────────────────────────────────
    conn.commit()
    
    # Print final schema
    print("\n[migrate] Final 'users' table schema:")
    cursor.execute("PRAGMA table_info(users)")
    for row in cursor.fetchall():
        print(f"  {row[1]:25s}  {row[2]:20s}  nullable={not row[3]}  default={row[4]}")
    
    if table_exists(cursor, "verification_sessions"):
        print("\n[migrate] Final 'verification_sessions' table schema:")
        cursor.execute("PRAGMA table_info(verification_sessions)")
        for row in cursor.fetchall():
            print(f"  {row[1]:25s}  {row[2]:20s}  nullable={not row[3]}  default={row[4]}")
    
    conn.close()
    print("\n[migrate] [DONE] Migration completed successfully!")


if __name__ == "__main__":
    db_file = str(DB_PATH)
    
    # Allow overriding DB path via CLI argument
    if len(sys.argv) > 1:
        db_file = sys.argv[1]
    
    print(f"[migrate] Target database: {db_file}")
    migrate(db_file)
