# ADR 0001: Monorepo and Modular Monolith Architecture

- **Status:** Accepted *(Reconstructed decision based on current implementation and `docs/reference/architecture.md`)*
- **Date:** 2026-12-04 *(documented)*

---

## Context

Valence consists of a Spring Boot 4.1 REST API (`backend/`) and a React 19 + TypeScript SPA (`frontend/`) backed by a single PostgreSQL 16 database (`docker-compose.yml`). Both parts share tightly coupled API contracts (`/api/v1/**`), monetary formatting conventions, and authentication flows.

## Decision

Organize the repository as a **single monorepo** (`backend/`, `frontend/`, `docs/`) with a **layered modular monolith** on the backend (`Controller → Service → Repository → Database` plus internal Spring domain events).

## Alternatives Considered

- **Separate repositories (`backend` and `frontend`):** Would require cross-repo synchronization for `/api/v1` DTO changes and separate local orchestration.
- **Microservices (e.g., separate Auth, Transactions, Budgets, Analytics services):** Would introduce distributed transactions, inter-service network latency, and operational complexity not justified by the current single-database domain.

## Consequences

- **Positive:** Simple local setup (`docker compose up -d` + `npm run dev`), atomic backend transactions across accounts/transactions/budgets, and direct visibility into API contract changes across both stacks.
- **Negative / Trade-offs:** Backend deploys as a single unit; scaling individual domains independently (e.g., future OCR processing) would require extracting workers or services later.

## References

- [System Overview](../architecture/system-overview.md)
- [docs/reference/architecture.md](../reference/architecture.md)
- [docker-compose.yml](../../docker-compose.yml)
