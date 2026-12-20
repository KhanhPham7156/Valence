# Docker & Infrastructure

This document clearly separates **what is currently implemented** in the repository from **recommendations for production deployment**.

---

## 1. Current Implementation

### Container & Local Stack (`docker-compose.yml` + `backend/Dockerfile`)

`docker-compose.yml` defines two services on the default Compose bridge network:
1. **`postgres` (`finance-tracker-db`):**
   - Image: `postgres:16-alpine` (multi-arch, supports `linux/amd64` and `linux/arm64`)
   - Port: `${DB_PORT:-5432}:5432`
   - Persistence: Named volume `postgres_data:/var/lib/postgresql/data`
   - Health check: `pg_isready -U ${DB_USERNAME:-postgres} -d ${POSTGRES_DB:-finance_tracker}` (every `10s`, timeout `5s`, `5` retries)
2. **`app` (`finance-tracker-app`):**
   - Built from `backend/Dockerfile` (multi-stage build: `maven:3.9-eclipse-temurin-21` compiles the JAR with `-DskipTests`, then copies `app.jar` into `eclipse-temurin:21-jre-alpine`; both base images are multi-arch and build natively on Oracle Cloud `arm64` via `docker compose up -d --build`).
   - Depends on `postgres` with `condition: service_healthy`.
   - Port: `${APP_PORT:-8080}:8080`
   - Connects to `jdbc:postgresql://postgres:5432/${POSTGRES_DB:-finance_tracker}`.

### Local Development Diagram

```mermaid
flowchart LR
    DEV["Developer Browser<br/>(:5173)"]
    VITE["Vite Dev Server<br/>(Local host · npm run dev)"]

    subgraph DockerCompose ["Docker Compose Network (docker-compose.yml)"]
        APP["finance-tracker-app<br/>(Spring Boot 4.1 · :8080)"]
        DB[("finance-tracker-db<br/>(postgres:16-alpine · :5432)")]
        VOL[("Volume: postgres_data")]
    end

    DEV --> VITE
    VITE -->|"/api proxy -> localhost:8080"| APP
    APP -->|"JDBC :5432"| DB
    DB --- VOL
```

### Production Deployment Architecture

```mermaid
flowchart LR
    USER["End User Browser"]
    CF["Cloudflare Workers<br/>(https://valenceapp.dev<br/>frontend/wrangler.jsonc)"]

    subgraph OracleARM ["Oracle Cloud ARM Instance (linux/arm64)"]
        NGINX["Nginx + Certbot SSL<br/>(https://api.valenceapp.dev · :80/:443)"]
        subgraph ProdCompose ["Docker Compose (docker-compose.yml)"]
            APP["finance-tracker-app<br/>(Spring Boot 4.1 · :8080)"]
            DB[("finance-tracker-db<br/>(postgres:16-alpine · :5432)")]
            VOL[("Volume: postgres_data")]
        end
    end

    USER -->|"HTTPS static SPA"| CF
    USER -->|"HTTPS /api/v1"| NGINX
    NGINX -->|"proxy_pass http://127.0.0.1:8080"| APP
    APP -->|"JDBC :5432"| DB
    DB --- VOL
```

### Health Checks, Deployment & CI Notes (Current)
- **PostgreSQL health:** `docker compose ps` checks the `pg_isready` health check.
- **Backend readiness:** Spring Boot Actuator (`/actuator/health`) is **not** currently included in `backend/pom.xml`. Verify backend startup via `docker compose logs -f app` or `/swagger-ui.html`.
- **Frontend deployment:** Deployed as static assets on Cloudflare Workers (`frontend/wrangler.jsonc` with `workers_dev: false`, `preview_urls: false`, and SPA `not_found_handling` → `https://valenceapp.dev`), built with `VITE_API_BASE_URL=https://api.valenceapp.dev/api/v1`. There is no `frontend/Dockerfile` in `docker-compose.yml`.
- **Backend & Reverse Proxy (Production):** Running on an Oracle Cloud ARM (`arm64`) instance via `docker compose up -d --build`, fronted by Nginx reverse proxy (`127.0.0.1:8080`) + Let's Encrypt SSL (`certbot`) at `https://api.valenceapp.dev`. Note on Oracle Ubuntu instances: ingress ports (`80`, `443`) must be opened in both the VCN Security List and OS `iptables` (inserted *above* the default `REJECT` rule).
- **CI/CD:** Configured in [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml):
  - **CI** runs on every `push` / `pull_request` to `main` (and `workflow_dispatch`): `mvn -B test` (Java 21) for `backend/`, `npm run lint`, `npm test`, `npm run build` (Node 22) for `frontend/`, and `npm run typecheck`, `npm run lint`, `npm test` (Node 22) for `mobile/`.
  - **Backend CD (`deploy-backend`)** runs after `backend` tests pass when `backend/` or `docker-compose.yml` changes on `main` (or via `workflow_dispatch`). It connects over SSH to the Oracle Cloud ARM instance (`ORACLE_HOST`, `ORACLE_USER`, `ORACLE_SSH_KEY`), pulls `main`, runs `docker compose up -d --build --remove-orphans`, prunes dangling images, and verifies readiness on `http://127.0.0.1:${APP_PORT:-8080}/v3/api-docs`.
  - **Frontend CD (`deploy-frontend`)** runs after `frontend` checks pass when `frontend/` changes on `main` (or via `workflow_dispatch`). It builds with `VITE_API_BASE_URL=https://api.valenceapp.dev/api/v1` and deploys static assets to Cloudflare Workers via `cloudflare/wrangler-action@v3` (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).
  - **Mobile OTA CD (`deploy-mobile-ota`)** runs after `mobile` checks pass when `mobile/` changes on `main` (or via `workflow_dispatch`), serialized under concurrency group `deploy-mobile-ota-production`. It publishes an EAS OTA bundle via `npx eas-cli update --branch production --environment production --auto --non-interactive` with `EXPO_PUBLIC_API_BASE_URL=https://api.valenceapp.dev/api/v1`.
    - **GitHub Secret `EXPO_TOKEN`:** Create an Access Token at `expo.dev → Account Settings → Access Tokens` and store it in GitHub repository **Settings → Secrets and variables → Actions** as `EXPO_TOKEN` (never commit `EXPO_TOKEN` to Git or `.env`).
    - **Channel & native binary prerequisites:** Devices must have a native build containing `expo-updates` (`eas build --profile production`), and the `production` channel must be linked to the `production` branch (done automatically by the first `eas build --profile production`, or via `eas channel:create` / `eas channel:edit production --branch production`).
    - **Native rebuild & rollback rules:** `mobile/app.json` uses `runtimeVersion: { policy: "appVersion" }`; increment `expo.version` and run a new `eas build` whenever native dependencies, Expo SDK versions, or native `app.json` config change so older binaries do not fetch incompatible JS bundles. To roll back a faulty OTA update immediately, run `npx eas-cli update:republish --group <previous-working-group-id>`.

---

## 2. Production Recommendations *(Not Yet Implemented)*

Before deploying this application to a production environment, address the following gaps (also tracked in Phase 6 of [`docs/roadmap.md`](../roadmap.md)):

1. **Database Migrations:** Replace `spring.jpa.hibernate.ddl-auto: update` with versioned **Flyway** or **Liquibase** migrations and set `ddl-auto: validate` in production.
2. **Secrets & Port Hardening:** Never use the `docker-compose.yml` fallback `JWT_SECRET` or `postgres/postgres` credentials in production; override them in the server's `.env` file. When running behind Nginx, avoid exposing port `5432` (PostgreSQL) or direct `:8080` publicly (bind to `127.0.0.1` or block in Security Lists/`iptables`).
3. **Observability & Health Probes:** Add `spring-boot-starter-actuator` (`/actuator/health`) and metrics (`/actuator/prometheus`) for container health checks and monitoring.
4. **Distributed Rate Limiting & Caching:** Move Bucket4j state out of JVM `ConcurrentHashMap` into Redis if running multiple backend instances, and ensure trusted proxy headers are configured for `X-Forwarded-For`.
