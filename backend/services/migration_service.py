"""Non-destructive database backup and additive schema migration service."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
import sqlite3
from typing import Any, Dict, Optional

from sqlalchemy import Engine, inspect, text
from sqlalchemy.orm import Session

from backend.database import Base
from backend.models import Budget, Transaction, User


def create_verified_sqlite_backup(
    db_path: Path,
    backup_dir: Optional[Path] = None,
) -> Optional[Path]:
    """Create and verify an online SQLite backup before any schema migration."""
    resolved = Path(db_path).resolve()
    if not resolved.exists() or not resolved.is_file():
        return None

    target_dir = Path(backup_dir) if backup_dir else (resolved.parent / "backups")
    target_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup_path = target_dir / f"{resolved.stem}_pre_auth_{stamp}{resolved.suffix}"
    counter = 1
    while backup_path.exists():
        backup_path = target_dir / f"{resolved.stem}_pre_auth_{stamp}_{counter}{resolved.suffix}"
        counter += 1

    src_conn = sqlite3.connect(str(resolved))
    dst_conn = sqlite3.connect(str(backup_path))
    try:
        src_conn.backup(dst_conn)
        dst_conn.commit()

        integrity = dst_conn.execute("PRAGMA integrity_check").fetchone()
        if not integrity or integrity[0] != "ok":
            raise RuntimeError(f"Backup integrity verification failed: {integrity}")

        src_tables = [
            row[0]
            for row in src_conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
            ).fetchall()
        ]
        for table in src_tables:
            src_count = src_conn.execute(f'SELECT COUNT(*) FROM "{table}"').fetchone()[0]
            dst_count = dst_conn.execute(f'SELECT COUNT(*) FROM "{table}"').fetchone()[0]
            if src_count != dst_count:
                raise RuntimeError(
                    f"Backup verification mismatch on table '{table}': source={src_count}, backup={dst_count}"
                )
    finally:
        dst_conn.close()
        src_conn.close()

    return backup_path


def _has_column(inspector, table_name: str, column_name: str) -> bool:
    return any(col["name"] == column_name for col in inspector.get_columns(table_name))


def _has_index(inspector, table_name: str, index_name: str) -> bool:
    return any(idx["name"] == index_name for idx in inspector.get_indexes(table_name))


def _has_user_fk(inspector, table_name: str) -> bool:
    for fk in inspector.get_foreign_keys(table_name):
        if fk.get("referred_table") == "users" and "user_id" in (fk.get("constrained_columns") or []):
            return True
    return False


def run_safe_migrations(target_engine: Engine) -> Dict[str, Any]:
    """Run idempotent, non-destructive migrations across SQLite and PostgreSQL."""
    from backend import models  # noqa: F401

    inspector = inspect(target_engine)
    existing_tables = set(inspector.get_table_names())
    dialect = target_engine.dialect.name

    needs_tx_col = "transactions" in existing_tables and not _has_column(inspector, "transactions", "user_id")
    needs_budget_col = "budgets" in existing_tables and not _has_column(inspector, "budgets", "user_id")

    backup_created: Optional[str] = None
    if dialect == "sqlite" and (needs_tx_col or needs_budget_col):
        db_file = target_engine.url.database
        if db_file and db_file != ":memory:":
            backup_path = create_verified_sqlite_backup(Path(db_file))
            if backup_path:
                backup_created = str(backup_path)

    # Create any missing tables (users, user_sessions, etc.) without altering existing ones
    Base.metadata.create_all(bind=target_engine, checkfirst=True)

    # Refresh inspector after create_all
    inspector = inspect(target_engine)
    existing_tables = set(inspector.get_table_names())
    added_columns: list[str] = []
    added_indexes: list[str] = []

    with target_engine.begin() as conn:
        for table_name in ("transactions", "budgets"):
            if table_name not in existing_tables:
                continue

            if not _has_column(inspector, table_name, "user_id"):
                if dialect == "postgresql":
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN user_id INTEGER"))
                else:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN user_id INTEGER"))
                added_columns.append(f"{table_name}.user_id")

            idx_name = f"ix_{table_name}_user_id"
            if not _has_index(inspector, table_name, idx_name):
                conn.execute(
                    text(f"CREATE INDEX IF NOT EXISTS {idx_name} ON {table_name} (user_id)")
                )
                added_indexes.append(idx_name)

            if dialect == "postgresql" and not _has_user_fk(inspector, table_name):
                fk_name = f"fk_{table_name}_user_id"
                conn.execute(
                    text(
                        f"ALTER TABLE {table_name} "
                        f"ADD CONSTRAINT {fk_name} FOREIGN KEY (user_id) "
                        f"REFERENCES users(id) ON DELETE RESTRICT"
                    )
                )

    return {
        "dialect": dialect,
        "backup_path": backup_created,
        "added_columns": added_columns,
        "added_indexes": added_indexes,
    }


def get_unassigned_legacy_counts(db: Session) -> Dict[str, int]:
    """Return counts of unassigned legacy records (user_id IS NULL)."""
    tx_count = db.query(Transaction).filter(Transaction.user_id.is_(None)).count()
    budget_count = db.query(Budget).filter(Budget.user_id.is_(None)).count()
    return {
        "transactions": tx_count,
        "budgets": budget_count,
    }


def claim_legacy_records(db: Session, owner_email: str, dry_run: bool = False) -> Dict[str, Any]:
    """Explicitly assign unassigned legacy records (user_id IS NULL) to a verified shopkeeper."""
    normalized_email = owner_email.strip().lower()
    owner = db.query(User).filter(User.email == normalized_email).first()
    if not owner:
        raise ValueError(f"No registered user found with email '{normalized_email}'.")

    unassigned = get_unassigned_legacy_counts(db)
    if dry_run:
        return {
            "dry_run": True,
            "owner_id": owner.id,
            "owner_email": owner.email,
            "transactions_to_claim": unassigned["transactions"],
            "budgets_to_claim": unassigned["budgets"],
        }

    tx_updated = (
        db.query(Transaction)
        .filter(Transaction.user_id.is_(None))
        .update({"user_id": owner.id}, synchronize_session=False)
    )
    budget_updated = (
        db.query(Budget)
        .filter(Budget.user_id.is_(None))
        .update({"user_id": owner.id}, synchronize_session=False)
    )
    db.commit()

    return {
        "dry_run": False,
        "owner_id": owner.id,
        "owner_email": owner.email,
        "transactions_claimed": int(tx_updated or 0),
        "budgets_claimed": int(budget_updated or 0),
    }
