"""Tests for verified SQLite backups, additive migrations, Postgres config, and legacy claim."""

from datetime import date
from decimal import Decimal
import sqlite3
from pathlib import Path
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import sessionmaker
from sqlalchemy.schema import CreateTable

from backend.config import Settings
from backend.database import create_db_engine, init_db
from backend.models import Budget, Transaction, User, UserSession
from backend.services.migration_service import (
    claim_legacy_records,
    create_verified_sqlite_backup,
    get_unassigned_legacy_counts,
)


LEGACY_SCHEMA_SQL = """
CREATE TABLE transactions (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    transaction_type VARCHAR(16) NOT NULL,
    description VARCHAR(255) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    category VARCHAR(100) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,
    transaction_date DATE NOT NULL,
    created_at DATETIME NOT NULL
);
CREATE TABLE budgets (
    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    category VARCHAR(100) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    period VARCHAR(20) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL
);
"""


def test_verified_sqlite_backup_and_non_destructive_migration(tmp_path):
    db_file = tmp_path / "legacy_kirana.db"
    conn = sqlite3.connect(str(db_file))
    conn.executescript(LEGACY_SCHEMA_SQL)
    conn.execute(
        """
        INSERT INTO transactions (id, transaction_type, description, amount, category, payment_method, transaction_date, created_at)
        VALUES (7, 'sale', 'Legacy atta sale', 1450.50, 'Groceries', 'UPI', '2026-10-01', '2026-10-01T10:00:00')
        """
    )
    conn.execute(
        """
        INSERT INTO budgets (id, category, amount, period, start_date, end_date, created_at, updated_at)
        VALUES (3, 'Groceries', 5000.00, 'monthly', '2026-10-01', '2026-10-31', '2026-10-01T10:00:00', '2026-10-01T10:00:00')
        """
    )
    conn.commit()
    conn.close()

    explicit_backup = create_verified_sqlite_backup(db_file, backup_dir=tmp_path / "manual_backups")
    assert explicit_backup is not None and explicit_backup.exists()

    eng = create_db_engine(f"sqlite:///{db_file}")
    try:
        # First migration: creates automatic backup + adds users/user_sessions + nullable user_id columns
        init_db(eng)
        # Second migration: strictly idempotent
        init_db(eng)

        auto_backups = list((tmp_path / "backups").glob("legacy_kirana_pre_auth_*.db"))
        assert len(auto_backups) == 1

        Session = sessionmaker(bind=eng)
        db = Session()
        try:
            tx = db.query(Transaction).filter(Transaction.id == 7).one()
            assert tx.description == "Legacy atta sale"
            assert Decimal(tx.amount) == Decimal("1450.50")
            assert tx.user_id is None

            budget = db.query(Budget).filter(Budget.id == 3).one()
            assert budget.category == "Groceries"
            assert Decimal(budget.amount) == Decimal("5000.00")
            assert budget.user_id is None

            counts = get_unassigned_legacy_counts(db)
            assert counts == {"transactions": 1, "budgets": 1}

            # Register a user and claim unassigned legacy records explicitly
            owner = User(
                shopkeeper_name="Ramesh Patel",
                shop_name="Patel Kirana",
                email="ramesh@example.com",
                password_hash="$argon2id$v=19$m=65536,t=3,p=4$dummy$dummy",
            )
            other = User(
                shopkeeper_name="Sunita Devi",
                shop_name="Devi Store",
                email="sunita@example.com",
                password_hash="$argon2id$v=19$m=65536,t=3,p=4$dummy$dummy",
            )
            db.add_all([owner, other])
            db.commit()
            db.refresh(owner)
            db.refresh(other)

            # Add an already-owned transaction to ensure claiming never overwrites owned records
            owned_tx = Transaction(
                user_id=other.id,
                transaction_type="sale",
                description="Sunita milk sale",
                amount=Decimal("200.00"),
                category="Dairy",
                payment_method="Cash",
                transaction_date=date(2026, 11, 14),
            )
            db.add(owned_tx)
            db.commit()

            dry = claim_legacy_records(db, "ramesh@example.com", dry_run=True)
            assert dry["transactions_to_claim"] == 1
            assert dry["budgets_to_claim"] == 1

            claimed = claim_legacy_records(db, "ramesh@example.com", dry_run=False)
            assert claimed["transactions_claimed"] == 1
            assert claimed["budgets_claimed"] == 1

            db.expire_all()
            assert db.query(Transaction).filter(Transaction.id == 7).one().user_id == owner.id
            assert db.query(Budget).filter(Budget.id == 3).one().user_id == owner.id
            assert db.query(Transaction).filter(Transaction.id == owned_tx.id).one().user_id == other.id
        finally:
            db.close()
    finally:
        eng.dispose()


def test_postgres_url_and_ddl_compatibility():
    s_url = Settings(database_url="postgres://vk_user:secret@db.internal:5432/voicekirana")
    assert s_url.effective_database_url == "postgresql+psycopg://vk_user:secret@db.internal:5432/voicekirana"

    s_cloudsql = Settings(
        sql_host="/cloudsql/my-proj:asia-south1:vk-pg",
        sql_user="vk_app",
        sql_password="pw",
        sql_db_name="voicekirana",
    )
    rendered = str(s_cloudsql.effective_database_url)
    assert rendered.startswith("postgresql+psycopg://")
    assert "host=%2Fcloudsql%2Fmy-proj%3Aasia-south1%3Avk-pg" in rendered

    # Compile all ORM tables for PostgreSQL dialect to guarantee valid DDL
    pg_dialect = postgresql.dialect()
    for model in (User, UserSession, Transaction, Budget):
        ddl = str(CreateTable(model.__table__).compile(dialect=pg_dialect))
        assert f"CREATE TABLE {model.__tablename__}" in ddl
