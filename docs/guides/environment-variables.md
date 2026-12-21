# Environment Variables

Verified against `backend/src/main/resources/application.yaml`, `docker-compose.yml`, `frontend/.env.example`, and `frontend/src/lib/api-client.ts`.

---

## Backend Variables

| Variable | Required | Default in `application.yaml` | Default in `docker-compose.yml` | Description |
|---|---|---|---|---|
| `DB_URL` | Yes | *(none — must be set)* | `jdbc:postgresql://postgres:5432/${POSTGRES_DB:-finance_tracker}` | PostgreSQL JDBC URL (e.g., `jdbc:postgresql://localhost:5432/finance_tracker` for local runs) |
| `DB_USERNAME` | Yes | *(none — must be set)* | `postgres` | PostgreSQL username |
| `DB_PASSWORD` | Yes | *(none — must be set)* | `postgres` | PostgreSQL password |
| `JWT_SECRET` | Yes | *(none — must be set)* | `change-this-to-a-secure-256-bit-secret-key-in-production` | HMAC-SHA signing key for JWTs (must be at least 256 bits / 32+ characters; **always override in production**) |
| `JWT_EXPIRATION` | No | `900000` (15 min) | `900000` | Access token lifetime in milliseconds |
| `FLYWAY_ENABLED` | No | `true` | `true` | Enable Flyway SQL migrations on startup (`db/migration/V1__baseline.sql`, ...) |
| `JPA_DDL_AUTO` | No | `validate` | `validate` | Hibernate DDL validation mode (`validate` recommended with Flyway) |
| `JPA_SHOW_SQL` | No | `false` | `false` | Log SQL statements emitted by Hibernate |
| `JPA_FORMAT_SQL` | No | `false` | `false` | Pretty-print logged Hibernate SQL |
| `HIKARI_MIN_IDLE` | No | `5` | `5` | Minimum idle PostgreSQL connections in HikariCP pool |
| `HIKARI_MAX_POOL_SIZE` | No | `15` | `15` | Maximum PostgreSQL connections in HikariCP pool |
| `AVATAR_UPLOAD_DIR` | No | `./uploads/avatars` | `./uploads/avatars` | Local directory for storing validated user avatar images |
| `AVATAR_MAX_BYTES` | No | `2097152` (2 MB) | `2097152` | Maximum allowed avatar upload size in bytes |
| `SEPAY_ENABLED` | No | `false` | `false` | Master switch for SePay webhook ingestion (`POST /api/v1/webhooks/sepay` returns `503` when `false`) |
| `SEPAY_WEBHOOK_AUTH_MODE` | No | `HMAC` | `HMAC` | Webhook verification mode: `HMAC` (`X-SePay-Signature` + `X-SePay-Timestamp`, recommended) or `API_KEY` (`Authorization: Apikey <KEY>`) |
| `SEPAY_WEBHOOK_SECRET` | No | `""` | `""` | HMAC-SHA256 signing secret configured on `my.sepay.vn` (required when `SEPAY_ENABLED=true` and mode is `HMAC`) |
| `SEPAY_WEBHOOK_API_KEY` | No | `""` | `""` | Webhook API Key (required when `SEPAY_ENABLED=true` and mode is `API_KEY`) |
| `SEPAY_WEBHOOK_MAX_SKEW_SECONDS` | No | `300` | `300` | Maximum allowed timestamp drift in seconds for HMAC replay protection |
| `SEPAY_API_BASE_URL` | No | `https://userapi.sepay.vn/v2` | `https://userapi.sepay.vn/v2` | SePay API v2 base URL (use `https://userapi-sandbox.sepay.vn/v2` for Test mode / sandbox) |
| `SEPAY_API_TOKEN` | No | `""` | `""` | Optional SePay Company API Token for manual sync (`POST /api/v1/bank-mappings/{id}/sync`) and remote account lookup (`GET /api/v1/bank-mappings/remote-accounts`) |

> **Local webhook testing:** Do not use `localhost` or private IPs in `my.sepay.vn`. Forward local callbacks using `sepay webhook listen` (from SePay CLI) or a Cloudflare Tunnel / ngrok URL, and keep secrets strictly in `.env` (never committed).

### Docker Compose Port & Database Overrides
`docker-compose.yml` also reads:
- `POSTGRES_DB` (default: `finance_tracker`)
- `DB_PORT` (default: `5432`)
- `APP_PORT` (default: `8080`)

> **Templates:** Copy [`.env.example`](../../.env.example) to `.env` at the repo root for Docker Compose / backend variables, and [`frontend/.env.example`](../../frontend/.env.example) to `frontend/.env` for frontend variables.

---

## Frontend Variables (`frontend/.env.example`)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` | Base URL used by `apiClient` (`frontend/src/lib/api-client.ts`). Keep `/api/v1` in local dev to use Vite's `/api` proxy; set to `https://api.valenceapp.dev/api/v1` in production builds on Cloudflare Workers. |

---

## Mobile Variables (`mobile/`)

| Variable | Default | Description |
|---|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | *(set per EAS profile / `.env`)* | Base URL used by the Expo mobile app (`mobile/src/lib/api-client.ts`), e.g. `https://api.valenceapp.dev/api/v1` in production. |
