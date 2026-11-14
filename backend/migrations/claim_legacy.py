"""CLI tool for explicitly claiming unassigned legacy khata records by their rightful owner.

Usage:
    python -m backend.migrations.claim_legacy --email shopkeeper@example.com --dry-run
    python -m backend.migrations.claim_legacy --email shopkeeper@example.com
"""

import argparse
import json
import sys

from backend.database import SessionLocal, init_db
from backend.services.migration_service import claim_legacy_records, get_unassigned_legacy_counts


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Inspect or claim unassigned legacy VoiceKirana transactions and budgets."
    )
    parser.add_argument("--email", help="Registered email address of the rightful shopkeeper owner.")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview how many unassigned records would be claimed without modifying the database.",
    )
    parser.add_argument(
        "--status",
        action="store_true",
        help="Only print unassigned legacy record counts and exit.",
    )
    args = parser.parse_args()

    init_db()
    db = SessionLocal()
    try:
        if args.status or not args.email:
            counts = get_unassigned_legacy_counts(db)
            print(json.dumps({"unassigned_legacy_records": counts}, indent=2))
            if not args.status and not args.email:
                print("Pass --email <owner_email> to claim unassigned records.", file=sys.stderr)
                return 1
            return 0

        result = claim_legacy_records(db, owner_email=args.email, dry_run=args.dry_run)
        print(json.dumps(result, indent=2))
        return 0
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
