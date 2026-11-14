# VoiceKirana — Multi-User Voice-First Digital Khata & Shop Management

VoiceKirana is a secure, multi-user voice-first digital ledger (khata) and business management application built for Indian shopkeepers and kirana store owners. Every shopkeeper registers their own shop account and gets completely isolated transactions, budgets, dashboard summaries, and analytics powered by **Gnani AI Prisma v3.0** speech-to-text.

---

## 1. Security & Multi-User Architecture

- **Password Hashing**: Argon2id (`argon2-cffi`, `Type.ID`) with per-password random salts and timing-safe verification.
- **Persistent Sessions**: Server-side `user_sessions` table backed by SHA-256 hashed 256-bit random tokens delivered via `HttpOnly`, `SameSite=Lax` cookies (`Secure` enforced in production / HTTPS).
- **CSRF Protection**: Double-submit + server-session-bound `X-CSRF-Token` validation and `Origin`/`Referer` checks on every state-changing request (`POST`, `PUT`, `DELETE`).
- **Rate Limiting**: Sliding-window rate limiting on `/api/auth/login` and `/api/auth/register` (`429 Too Many Requests` + `Retry-After`).
- **Strict Ownership Enforcement**: Every private API endpoint (`/api/transactions*`, `/api/budgets*`, `/api/dashboard/summary`, `/api/analytics/summary`, `/api/voice/*`) derives `user_id` exclusively from the authenticated session cookie and filters all database queries and aggregates by `user_id`. Cross-account ID lookups return `404`.
- **Database Support**: Managed PostgreSQL (`postgresql+psycopg://...` or Cloud SQL `SQL_HOST`/`SQL_USER`/`SQL_PASSWORD`/`SQL_DB_NAME`) for production persistence, with SQLite WAL mode retained for local development and isolated Pytest suites.

---

## 2. Routes & Workflow

- **Frontend** (React 19 + Vite, Chart.js, Tailwind CSS v4, Browser `MediaRecorder` API):
  - `/` — Public Landing Page with custom VoiceKirana SVG brand identity and **Get Started** CTA.
  - `/login`, `/register` — Shopkeeper authentication (Shopkeeper Name, Shop Name, Email, Password).
  - `/app` — Authenticated Shopkeeper Dashboard (KPIs, Gnani voice recorder orb, editable review flow, Business Performance chart, Quick Actions).
  - `/app/transactions` — Searchable, filterable, sortable Transaction History with single & confirmed bulk deletion.
  - `/app/budgets` — Category Budget Management with Normal / Approaching limit / Exceeded thresholds.
  - `/app/analytics` — Financial Analytics charts with date presets and category breakdowns.
- **Backend** (Python 3.11, FastAPI, SQLAlchemy 2, Pydantic v2, Argon2id, Pytest):
  - Runs on `127.0.0.1:8001` (proxied from Vite `/api/*` on port `3000`).
- **Speech-to-Text**: **Gnani AI Prisma v3.0** (`POST https://api.vachana.ai/stt/v3`) accessed exclusively through FastAPI (`backend/services/gnani_service.py`) after session & CSRF validation.

---

## 3. Database Schema & Safe Legacy Data Preservation

Tables managed via non-destructive additive migrations (`backend/services/migration_service.py`):
- `users`: `id`, `shopkeeper_name`, `shop_name`, `email` (unique lowercase), `password_hash` (Argon2id), `is_active`, `created_at`, `updated_at`.
- `user_sessions`: `id`, `token_hash` (unique SHA-256), `csrf_token`, `user_id` (FK → `users.id`), `expires_at`, `revoked_at`, `created_at`, `last_seen_at`.
- `transactions`: `id`, `user_id` (nullable FK → `users.id`), `transaction_type`, `description`, `amount`, `category`, `payment_method`, `transaction_date`, `created_at`.
- `budgets`: `id`, `user_id` (nullable FK → `users.id`), `category`, `amount`, `period`, `start_date`, `end_date`, `created_at`, `updated_at`.

### Non-Destructive Upgrade & Legacy Claiming
- Before modifying an existing SQLite database, `run_safe_migrations()` creates and row-count-verifies an online backup under `backups/`.
- Existing legacy rows without an owner retain `user_id = NULL` and are **never** exposed to newly registered users or arbitrary sessions.
- The rightful shopkeeper can inspect and claim unassigned legacy records after registering via:
  ```bash
  .venv/bin/python -m backend.migrations.claim_legacy --status
  .venv/bin/python -m backend.migrations.claim_legacy --email owner@example.com --dry-run
  .venv/bin/python -m backend.migrations.claim_legacy --email owner@example.com
  ```

---

## 4. API Endpoints

- `GET /api/health?check_gnani=false` — Backend, DB connectivity, and Gnani configuration check (no private data)
- `POST /api/auth/register` — Register shopkeeper account & issue `HttpOnly` session cookie
- `POST /api/auth/login` — Authenticate shopkeeper & issue `HttpOnly` session cookie
- `POST /api/auth/logout` — Revoke session & clear cookies (CSRF protected)
- `GET /api/auth/me` — Verify active session and fetch shopkeeper profile + CSRF token
- `POST /api/voice/transcribe` — Authenticated + CSRF-protected Gnani Prisma v3.0 audio transcription
- `POST /api/voice/extract` — Authenticated + CSRF-protected transaction extraction
- `POST /api/transactions`, `GET /api/transactions`, `GET /api/transactions/{id}`, `PUT /api/transactions/{id}`, `DELETE /api/transactions/{id}`, `DELETE /api/transactions/all?confirm=true` — Owner-scoped transaction CRUD
- `GET /api/budgets`, `POST /api/budgets`, `PUT /api/budgets/{id}`, `DELETE /api/budgets/{id}` — Owner-scoped budget management
- `GET /api/dashboard/summary`, `GET /api/analytics/summary?start_date=&end_date=` — Owner-scoped financial summaries

---

## 5. Setup & Running Locally

```bash
cp .env.example .env
npm install
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
npm run dev
```

For production with Managed PostgreSQL, set `ENVIRONMENT="production"`, `COOKIE_SECURE="true"`, a strong `AUTH_SECRET_KEY`, and `DATABASE_URL="postgresql+psycopg://USER:PASS@HOST:5432/DB"` (or `SQL_HOST`/`SQL_USER`/`SQL_PASSWORD`/`SQL_DB_NAME`).

---

## 6. Running Tests & Checks

```bash
.venv/bin/pytest -v
npm test
npm run lint
npm run build
```
