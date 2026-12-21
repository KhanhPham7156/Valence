# Local Setup Guide

All commands below are verified against `docker-compose.yml`, `backend/pom.xml`, `backend/mvnw*`, and `frontend/package.json`.

---

## Prerequisites

- **Option A (Containerized Backend + DB):** Docker & Docker Compose
- **Option B (Local Development):**
  - **Java 21** (`pom.xml` sets `<java.version>21</java.version>`)
  - **Maven** (or use the included `backend/mvnw` / `backend/mvnw.cmd` wrapper)
  - **Node.js 22+** and **npm** (for `frontend/`; required for `node --experimental-strip-types --test` and matches `.github/workflows/ci.yml`)
  - **PostgreSQL 16** (local install or via `docker compose up -d postgres`)

---

## Option 1: Docker Compose (PostgreSQL + Backend API)

```bash
# Start PostgreSQL 16 and build/start the Spring Boot backend
docker compose up -d --build

# Verify running containers and PostgreSQL healthcheck
docker compose ps
```

- **Backend API:** `http://localhost:8080/api/v1`
- **Health Probe:** `http://localhost:8080/actuator/health`
- **Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **Note:** `docker-compose.yml` does **not** currently include a `frontend` service. Run `frontend/` locally via Vite (see Option 2, step 3).

---

## Option 2: Local Backend + Frontend

### 1. Start PostgreSQL
```bash
docker compose up -d postgres
```

### 2. Run the Backend (`:8080`)
Set required environment variables (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` — see [Environment Variables](./environment-variables.md)), then start Spring Boot:

```bash
# Using Maven Wrapper (Linux / macOS)
cd backend && ./mvnw spring-boot:run

# Using Maven Wrapper (Windows PowerShell / CMD)
cd backend && .\mvnw.cmd spring-boot:run

# Or from repo root with system Maven
mvn -f backend/pom.xml spring-boot:run
```

On startup:
- **Flyway** applies versioned SQL migrations (`backend/src/main/resources/db/migration/V1__baseline.sql`, ...) and Hibernate (`ddl-auto: validate`) verifies schema alignment.
- `DefaultCategoryDataLoader` seeds default system categories (`INCOME` and `EXPENSE`) if none exist.

### 3. Run the Web Frontend (`:5173`)
```bash
npm --prefix frontend install
npm --prefix frontend run dev
```

Vite serves the SPA at `http://localhost:5173` and proxies `/api/*` requests to `http://localhost:8080` (`frontend/vite.config.ts`).

### 4. (Optional) Run the Mobile App (`mobile/`)
```bash
npm --prefix mobile install
npm --prefix mobile start
```
