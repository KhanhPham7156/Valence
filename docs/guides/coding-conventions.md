# Coding Conventions

These conventions reflect the rules in `AGENTS.md` and patterns observed across `backend/` and `frontend/`.

---

## Backend (`backend/`)

- **Layering:** Keep controllers thin—no business logic and no direct repository calls in `controller/`. All business logic and `@Transactional` boundaries live in `service/impl/`.
- **DTO Boundary:** Never return or accept JPA `@Entity` classes in controllers. Always map via `util/*Mapper`.
- **Entities:** Use `@Entity`/`@Table` with plural `snake_case` table names, `GenerationType.IDENTITY` `Long` IDs, `@CreationTimestamp`/`@UpdateTimestamp` `LocalDateTime` fields, and `deleted_at` for soft-deletes.
- **Money:** Always use `BigDecimal` (`NUMERIC(18, 2)` for accounts/transactions/budgets)—never `double` or `float`.
- **Logging:** Use SLF4J (`@Slf4j`)—never `System.out.println()`.
- **Exceptions:** Throw domain exceptions handled by `GlobalExceptionHandler`; never leak stack traces.

---

## Frontend (`frontend/`)

- **Feature Structure:** Place domain pages, API hooks, and components under `frontend/src/features/<domain>/`. Keep shared layout and UI primitives in `frontend/src/components/`.
- **API Client:** Always use `apiClient` from `src/lib/api-client.ts` (never raw `fetch` or unconfigured `axios`) so `Authorization: Bearer` headers and single-flight `401` refresh rotation apply.
- **Money Arithmetic:** Never perform arithmetic on monetary amounts with native JS `number`. Use `toDecimal()` / `decimal.js` and `formatMoney()` in `src/lib/money.ts`.
- **Forms & Validation:** Use React Hook Form + Zod (`@hookform/resolvers`, `zod`) as configured in `frontend/package.json`.

---

## Database & API Stability

- Do not alter the `/api/v1` prefix or break existing endpoint contracts.
- Database schema changes are managed with **Flyway** (`backend/src/main/resources/db/migration/`). Never modify an already-applied migration—always add a new versioned migration (`V<N>__<description>.sql`).
- Do not add new dependencies without explicit confirmation.
