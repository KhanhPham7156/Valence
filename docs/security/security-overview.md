# Security Overview

This document summarizes the security controls verified in `backend/` and `frontend/`, explicitly classifying each mechanism by its actual implementation status.

---

## Security Controls Matrix

| Area | Status | Verified Implementation & Notes |
|---|---|---|
| **Password Hashing** | **Implemented** | `BCryptPasswordEncoder` bean in `SecurityConfig.java`; used on registration (`AuthServiceImpl#register`), password reset (`AuthServiceImpl#resetPassword`), and password change (`UserServiceImpl`). |
| **Authentication (JWT)** | **Implemented** | Stateless `SessionCreationPolicy.STATELESS`. HMAC-SHA JWTs signed/verified via `JwtUtils` (`jjwt 0.13.0`) using `app.jwt.secret` (`JWT_SECRET`). Startup validation enforces `>= 32` bytes and fails fast on default placeholder secrets when `app.jwt.allow-default-secret=false` (`application-prod.yaml`). |
| **Refresh Token Rotation & Sessions** | **Implemented** | Opaque UUID refresh tokens stored in `refresh_tokens` with IP, User-Agent, device name, and expiry. `POST /api/v1/auth/refresh` deletes the used token and issues a new pair. Web SPA (`X-Client-Type: web`) uses `HttpOnly; SameSite=Lax` cookies (`Secure` + `.valenceapp.dev` in prod) and keeps `accessToken` in memory only (no tokens persisted in `localStorage`). Mobile clients continue using JSON body refresh tokens. |
| **Role-Based Access Control (RBAC)** | **Implemented** | `@EnableMethodSecurity` in `SecurityConfig`. `AdminController` and `AdminCategoriesController` enforce `@PreAuthorize("hasRole('ADMIN')")`; user endpoints require authentication and scope queries by authenticated `userId`. |
| **Disabled User Enforcement** | **Implemented** | Checked at login (`AuthServiceImpl`), refresh (`AuthServiceImpl`), and on every authenticated request (`JwtAuthenticationFilter` checks `userDetails.isEnabled()` and returns `403`). |
| **Account Lockout / Brute-Force Lock** | **Implemented** | `users.failed_login_attempts` and `users.locked_until` (`V3` migration). `LoginAttemptService` records failed logins in a `REQUIRES_NEW` transaction and locks accounts for 15 minutes after 5 consecutive failures (`423 Locked`). Admins can unlock via `PUT /api/v1/admin/users/{id}/unlock`. |
| **Email Verification & Password Reset** | **Implemented** | `user_verification_tokens` (`V4` migration) stores SHA-256 token hashes only. Endpoints `POST /api/v1/auth/verify-email`, `/resend-verification`, `/forgot-password`, and `/reset-password` (anti-enumeration responses; password reset revokes all active refresh tokens). Emails dispatched via `HttpEmailServiceImpl` (Resend HTTP API over `RestClient`, `noop` mode in local dev/tests). |
| **Input Validation** | **Implemented** | Jakarta Bean Validation (`@Valid`) on controller request DTOs; `GlobalExceptionHandler` maps `MethodArgumentNotValidException` to structured `400` responses without stack traces. |
| **SQL Injection Prevention** | **Implemented** | All persistence uses Spring Data JPA derived queries, JPQL, and JPA Criteria `Specification` (`TransactionSpecifications`) with bound parameters—no raw string-concatenated SQL. |
| **Rate Limiting** | **Implemented (Caffeine Bounded In-Memory)** | `RateLimitingFilter` + `RateLimiterServiceImpl` using Bucket4j (`8.10.1`) backed by Caffeine caches with `maximumSize` (`10,000`) and `expireAfterAccess` (`30m`) per route group (`login: 5/60s`, `register: 3/60s`, `auth: 10/60s`, `api: 60/60s`, `admin: 20/60s`, `webhook: 120/60s`). Uses Tomcat `RemoteIpValve` (`server.forward-headers-strategy=native`) so `X-Forwarded-For` is only trusted from configured internal proxies. |
| **SePay Webhook Auth** | **Implemented** | `SepayWebhookServiceImpl` verifies raw request body with constant-time HMAC-SHA256 (`X-SePay-Signature` + `X-SePay-Timestamp` with configurable 300s replay skew window, default mode) or `Authorization: Apikey <KEY>` mode. Auth failures are recorded in `security_audit_logs`. |
| **Security Headers** | **Implemented** | `SecurityConfig` configures `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, and `Strict-Transport-Security`. `frontend/public/_headers` sets CSP and frame/sniffing headers on Cloudflare Workers static assets. |
| **Security Audit Logs** | **Implemented** | `security_audit_logs` (`V3` migration) + `SecurityAuditServiceImpl` (`REQUIRES_NEW`) records login success/failure, lockout, logout, session revocation, password change/reset, email verification, admin user actions, and SePay webhook auth failures. Queryable by admins via `GET /api/v1/admin/audit-logs`. |
| **Avatar Upload Validation** | **Implemented** | `LocalAvatarStorageServiceImpl` validates MIME type, magic bytes (JPEG/PNG/WebP), and max size (2 MB), prevents path traversal, and serves files with `X-Content-Type-Options: nosniff`. |
| **Swagger / OpenAPI Exposure** | **Implemented (Env-Gated)** | Controlled via `SWAGGER_ENABLED` (`springdoc.api-docs.enabled` & `springdoc.swagger-ui.enabled`), disabled by default in `application-prod.yaml`. |
| **CORS Policy** | **Implemented (Env-Driven)** | `CorsConfigurationSource` in `SecurityConfig.java` loads `app.cors.allowed-origins` (`CORS_ALLOWED_ORIGINS`, prod default `https://valenceapp.dev`) with explicit allowed headers and `allowCredentials(true)`. |
| **CI Security Scanning** | **Implemented** | `.github/workflows/security.yml` and `ci.yml` run **Gitleaks** (secret scanning), **Trivy** (filesystem & GHCR container image vulnerability scanning), **CodeQL** SAST (`java-kotlin` & `javascript-typescript`), and **Dependabot** grouped updates. |
| **Error Handling / Information Exposure** | **Implemented** | `GlobalExceptionHandler` catches unhandled exceptions and returns generic `500` `"System error, please try again later"` without stack traces. |
| **CSRF Protection** | **Intentionally Disabled (Bearer + Custom Header)** | `http.csrf(AbstractHttpConfigurer::disable)` in `SecurityConfig`. Authenticated API requests use `Authorization: Bearer` headers; Web refresh/logout cookie endpoints require `SameSite=Lax` plus the custom `X-Client-Type: web` header (which triggers CORS preflight). |

---

## Remaining Operational Notes

1. **Multi-Replica Rate Limiting:** Caffeine-backed Bucket4j bounds memory on a single JVM node; if scaling horizontally to multiple backend replicas, move rate-limit buckets to Redis (Roadmap Phase 6).
2. **Nginx `CF-Connecting-IP` Header:** Behind Cloudflare + Nginx, set `proxy_set_header X-Forwarded-For $http_cf_connecting_ip;` in Nginx so Tomcat `RemoteIpValve` resolves the verified end-user IP even if a client sends a forged `X-Forwarded-For` header.
3. **Production Profile & Secrets:** Run production with `SPRING_PROFILES_ACTIVE=prod`, a cryptographically random 256-bit+ `JWT_SECRET`, `SEPAY_WEBHOOK_AUTH_MODE=HMAC` with `SEPAY_WEBHOOK_SECRET`, and `MAIL_PROVIDER=resend` with `RESEND_API_KEY` after verifying `valenceapp.dev` DNS records.
