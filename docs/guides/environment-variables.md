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
