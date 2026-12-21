# Security Overview

This document summarizes the security controls verified in `backend/` and `frontend/`, explicitly classifying each mechanism by its actual implementation status.

---

## Security Controls Matrix

| Area | Status | Verified Implementation & Notes |
|---|---|---|
| **Password Hashing** | **Implemented** | `BCryptPasswordEncoder` bean in `SecurityConfig.java`; used on registration (`AuthServiceImpl#register`) and password change (`UserServiceImpl`). |
| **Authentication (JWT)** | **Implemented** | Stateless `SessionCreationPolicy.STATELESS`. HMAC-SHA JWTs signed/verified via `JwtUtils` (`jjwt 0.13.0`) using `app.jwt.secret` (`JWT_SECRET`). |
| **Refresh Token Rotation & Sessions** | **Implemented** | Opaque UUID refresh tokens stored in `refresh_tokens` with IP, User-Agent, device name, and expiry. `POST /api/v1/auth/refresh` deletes the used token and issues a new pair. Users can list/revoke sessions; admins revoking/disabling a user clear active refresh tokens. |
| **Role-Based Access Control (RBAC)** | **Implemented** | `@EnableMethodSecurity` in `SecurityConfig`. `AdminController` and `AdminCategoriesController` enforce `@PreAuthorize("hasRole('ADMIN')")`; user endpoints require authentication and scope queries by authenticated `userId`. |
| **Disabled User Enforcement** | **Implemented** | Checked at login (`AuthServiceImpl`), refresh (`AuthServiceImpl`), and on every authenticated request (`JwtAuthenticationFilter` checks `userDetails.isEnabled()` and returns `403`). |
| **Input Validation** | **Implemented** | Jakarta Bean Validation (`@Valid`) on controller request DTOs; `GlobalExceptionHandler` maps `MethodArgumentNotValidException` to structured `400` responses without stack traces. |
| **SQL Injection Prevention** | **Implemented** | All persistence uses Spring Data JPA derived queries, JPQL, and JPA Criteria `Specification` (`TransactionSpecifications`) with bound parameters—no raw string-concatenated SQL. |
| **Rate Limiting** | **Implemented (In-Memory)** | `RateLimitingFilter` + `RateLimiterServiceImpl` using Bucket4j (`8.10.1`) token buckets keyed by `user:<username>` (authenticated) or `ip:<addr>` (anonymous). Configured per route group in `application.yaml` (`login: 5/60s`, `register: 3/60s`, `auth: 10/60s`, `api: 60/60s`, `admin: 20/60s`, `webhook: 120/60s`). |
| **SePay Webhook Auth** | **Implemented** | `SepayWebhookServiceImpl` verifies raw request body with constant-time HMAC-SHA256 (`X-SePay-Signature` + `X-SePay-Timestamp` with configurable replay skew window) or `Authorization: Apikey <KEY>` mode. |
| **Avatar Upload Validation** | **Implemented** | `LocalAvatarStorageServiceImpl` validates MIME type, magic bytes (JPEG/PNG/WebP), and max size (2 MB), prevents path traversal, and serves files with `X-Content-Type-Options: nosniff`. |
| **CI Security Scanning** | **Implemented** | `.github/workflows/security.yml` and `ci.yml` run **Gitleaks** (secret scanning), **Trivy** (filesystem & GHCR container image vulnerability scanning), **CodeQL** SAST (`java-kotlin` & `javascript-typescript`), and **Dependabot** grouped updates. |
| **Error Handling / Information Exposure** | **Implemented** | `GlobalExceptionHandler` catches unhandled exceptions and returns generic `500` `"System error, please try again later"` without stack traces. |
| **CSRF Protection** | **Intentionally Disabled** | `http.csrf(AbstractHttpConfigurer::disable)` in `SecurityConfig` because the API is stateless and authenticates via `Authorization: Bearer` headers (not cookies). |
| **CORS Policy** | **Implemented** | `CorsConfigurationSource` in `SecurityConfig.java` allows `https://valenceapp.dev` and `http://localhost:5173` with `GET, POST, PUT, PATCH, DELETE, OPTIONS` and `allowCredentials(true)`. |
| **Email Verification & Password Reset** | **Not Implemented** | `users.email_verified` exists (defaults to `false`), but `/auth/verify-email`, `/auth/forgot-password`, and `/auth/reset-password` are not implemented. |
| **Account Lockout / Brute-Force Lock** | **Not Implemented** | No failed-login counter or temporary account lockout; brute-force mitigation relies on `login` rate limiting (`5 req / 60s`). |
| **Security Headers / Audit Logs** | **Not Implemented** | Only Spring Security defaults apply; no custom CSP/HSTS configuration or dedicated security audit log table exists. |

---

## Potential Risks & Limitations

1. **In-Memory Rate Limiting (`ConcurrentHashMap`):** `RateLimiterServiceImpl` stores Bucket4j buckets in JVM memory. Rate limits reset on restart, do not share state across multiple backend replicas, and `ConcurrentHashMap` entries are not evicted over time.
2. **Trusted `X-Forwarded-For` Header:** `RateLimitingFilter#getClientIp` reads the first IP from `X-Forwarded-For` unconditionally. In production behind Nginx (`https://api.valenceapp.dev`), ensure port `8080` is not directly reachable from the internet and Nginx overwrites/sanitizes `X-Forwarded-For` so unauthenticated callers cannot spoof the header to bypass IP-based rate limits.
3. **Default Development `JWT_SECRET` in `docker-compose.yml`:** `docker-compose.yml` falls back to `change-this-to-a-secure-256-bit-secret-key-in-production` if `JWT_SECRET` is unset. Production deployments **must** override `JWT_SECRET` with a cryptographically random 256-bit+ secret.
4. **Open Swagger UI Endpoints:** `/v3/api-docs/**`, `/swagger-ui/**`, and `/swagger-ui.html` are `permitAll()` in `SecurityConfig`. Consider restricting or disabling them in production.
5. **Client-Side Token Storage:** `frontend/src/stores/authStore.ts` holds JWT/refresh tokens in memory/Zustand state (rather than `HttpOnly` cookies), which makes tokens accessible to JavaScript if an XSS vulnerability is introduced.
