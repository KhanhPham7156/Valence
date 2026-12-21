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
        APP["finance-tracker-app<br/>(Spring Boot 4.2 · :8080)"]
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
            APP["finance-tracker-app<br/>(Spring Boot 4.2 · :8080)"]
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

### Health Checks, Deployment & CI/CD Notes (Current)
- **PostgreSQL health:** `docker compose ps` checks the `pg_isready` health check.
- **Backend readiness:** Spring Boot Actuator is enabled (`management.endpoints.web.exposure.include: health`, `probes.enabled: true`), exposing `/actuator/health`, `/actuator/health/liveness`, and `/actuator/health/readiness` (with `show-details: never`).
- **Database migrations:** Managed automatically on startup by **Flyway** (`V1__baseline.sql`, `baseline-on-migrate: true`, `ddl-auto: validate`).
- **Frontend deployment:** Deployed as static assets on Cloudflare Workers (`frontend/wrangler.jsonc` with `workers_dev: false`, `preview_urls: false`, and SPA `not_found_handling` → `https://valenceapp.dev`), built with `VITE_API_BASE_URL=https://api.valenceapp.dev/api/v1`. There is no `frontend/Dockerfile` in `docker-compose.yml`.
- **Backend & Reverse Proxy (Production):** Running on an Oracle Cloud ARM (`arm64`) instance via Docker Compose pulling prebuilt images from GHCR (`ghcr.io/khanhpham7156/valence-backend`), fronted by Nginx reverse proxy (`127.0.0.1:8080`) + Let's Encrypt SSL (`certbot`) at `https://api.valenceapp.dev`. Note on Oracle Ubuntu instances: ingress ports (`80`, `443`) must be opened in both the VCN Security List and OS `iptables` (inserted *above* the default `REJECT` rule).
- **CI/CD:** Configured in [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml):
  - **Change detection (`changes`) & CI checks:** Runs on every `push` / `pull_request` to `main` (and `workflow_dispatch`):
    - `backend`: `mvn -B test` (Java 21) with a PostgreSQL 16 service container, JUnit test reporter, and JaCoCo coverage artifact upload.
    - `frontend`: `npm run lint`, `npm test`, `npm run build` (Node 22), plus `preview-frontend` on pull requests.
    - `mobile`: `npm run typecheck`, `npm run lint`, `npm test` (Node 22), with native-config change warnings.
    - `ci-gate`: unified status check aggregating all CI jobs.
  - **Backend Image & CD (`build-backend-image` → `deploy-backend`):** Builds and pushes the `linux/arm64` image to GHCR, scans it with **Trivy**, then connects over SSH to the Oracle Cloud ARM instance (`ORACLE_HOST`, `ORACLE_USER`, `ORACLE_SSH_KEY`), pulls the new image, verifies `/actuator/health/readiness`, and **automatically rolls back** to the previous image tag if the health check fails.
  - **Frontend CD (`deploy-frontend`):** Builds with `VITE_API_BASE_URL=https://api.valenceapp.dev/api/v1` and deploys static assets to Cloudflare Workers via `cloudflare/wrangler-action@v3` (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).
  - **Mobile OTA CD (`deploy-mobile-ota`):** Serialized under concurrency group `deploy-mobile-ota-production`, publishes an EAS OTA bundle via `npx eas-cli update --branch production --environment production --auto --non-interactive` with `EXPO_PUBLIC_API_BASE_URL=https://api.valenceapp.dev/api/v1` (`EXPO_TOKEN`).
    - **Native rebuild & rollback rules:** `mobile/app.json` uses `runtimeVersion: { policy: "appVersion" }`; increment `expo.version` and run a new `eas build` whenever native dependencies, Expo SDK versions, or native `app.json` config change. To roll back a faulty OTA update, run `npx eas-cli update:republish --group <previous-working-group-id>`.
- **Security & Release Automation:**
  - [`.github/workflows/security.yml`](../../.github/workflows/security.yml): **Gitleaks** secret scanning, **Trivy** filesystem vulnerability/misconfig scanning, and **CodeQL** SAST (`java-kotlin` & `javascript-typescript`).
  - [`.github/workflows/release-please.yml`](../../.github/workflows/release-please.yml) & [`.github/dependabot.yml`](../../.github/dependabot.yml): automated semantic versioning/changelogs and grouped monthly dependency updates.

---

## 2. Production Recommendations *(Not Yet Implemented)*

Remaining infrastructure enhancements (also tracked in Phase 6 of [`docs/reference/roadmap.md`](../reference/roadmap.md)):

1. **Secrets & Port Hardening:** Never use the `docker-compose.yml` fallback `JWT_SECRET` or `postgres/postgres` credentials in production; override them in the server's `.env` file. When running behind Nginx, avoid exposing port `5432` (PostgreSQL) or direct `:8080` publicly (bind to `127.0.0.1` or block in Security Lists/`iptables`).
2. **Metrics & Dashboards:** Add Micrometer Prometheus (`/actuator/prometheus`) and Grafana dashboards for latency, JVM, and HikariCP metrics.
3. **Distributed Rate Limiting & Caching:** Move Bucket4j state and Caffeine cache out of JVM memory into Redis if scaling beyond a single backend instance, and ensure trusted proxy headers are configured for `X-Forwarded-For`.
