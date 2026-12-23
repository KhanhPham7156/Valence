# Changelog

## [0.1.2](https://github.com/KhanhPham7156/Valence/compare/v0.1.1...v0.1.2) (2026-12-23)


### Features

* **accounts:** soft-delete SePay bank mappings on account deletion ([87a1682](https://github.com/KhanhPham7156/Valence/commit/87a16821e2c13bf13d743089fa0b73f29691cbda))
* **clients:** implement auth verification, password reset, web recurring, and admin audit/unlock ([a6649d2](https://github.com/KhanhPham7156/Valence/commit/a6649d2f13920fc9585b9fa38ce9e19a0de3922d))
* **clients:** implement auth verification, password reset, web recurring, and admin audit/unlock ([31fd4ff](https://github.com/KhanhPham7156/Valence/commit/31fd4ff485f1148eb0cb4eb51b6b97d7647f5b7c))
* **idempotency:** add HTTP Idempotency-Key support across backend, web, and mobile ([a2e34f7](https://github.com/KhanhPham7156/Valence/commit/a2e34f7539927a2b9215b959254cb4020543868b))
* **idempotency:** add HTTP Idempotency-Key support across mutating APIs ([23969d1](https://github.com/KhanhPham7156/Valence/commit/23969d18ccbf7dd83819f88614ad03cb1b7c723d))
* **mobile:** attach Idempotency-Key header on POST requests and retries ([c2452eb](https://github.com/KhanhPham7156/Valence/commit/c2452eba761e68dd41cc48baa0bc6557b7af4ccf))
* **security:** 4-phase security hardening and HTTP email auth flows ([5e23846](https://github.com/KhanhPham7156/Valence/commit/5e2384604b1963ab7dda12609ee0e701cdd9b5a9))
* **security:** implement 4-phase security hardening and HTTP email auth flows ([b527b42](https://github.com/KhanhPham7156/Valence/commit/b527b421d39e3214024c92e36f2f696868d6c70f))


### Bug Fixes

* **ci:** force checkout and reset deploy repo to origin/main ([097d1e1](https://github.com/KhanhPham7156/Valence/commit/097d1e1b3bc4663b79e23f59859950e464c96f83))

## 0.1.1 (2026-12-20)

Release **v0.1.1** marks the first packaged milestone of **Valence**, bringing together the Spring Boot backend API, React web app, Expo React Native mobile app, SePay bank integration, and CI/CD pipeline.

### Highlights

#### Backend & API
- **Authentication & Security:** JWT auth, active session viewing and revocation, rate limiting, and CORS configuration (including Expo web `localhost:8081`).
- **Core Finance Modules:**
  - **Accounts:** Full account CRUD with soft delete (admin restore) and automatic balance updates on transactions.
  - **Transactions & Recurring Transactions:** Filtered/paginated ledger, detail view, update/soft-delete, and full recurring transaction management.
  - **Categories:** Categories & sub-categories CRUD, admin default category management, and per-user hiding/deleting of default categories.
  - **Budgets & Alerts:** Budget CRUD with period calculation, progress tracking, and alerts.
  - **Analytics:** Summary, category breakdown, top categories, period comparison, and balance history endpoints.
- **Profile & Avatars:** Profile updates, validated avatar upload/delete/public serving endpoints, and Swagger/OpenAPI docs.

#### SePay Bank Integration
- Added SePay webhook ingestion, bank account mappings, balance reconciliation, and SePay API v2 sync.
- Unified SePay bank linking cards and modals across web and mobile.

#### Web Frontend
- Valence brand identity (logo, favicon, design tokens, theme store), shared accessible UI primitives, toast notifications, and `decimal.js` money helpers.
- Complete pages for **Dashboard** (5-endpoint analytics), **Transactions** (filters, modal, CSV export), **Accounts & Categories**, **Budgets & Alerts**, **Settings** (profile, avatar upload, password, active sessions), and **Admin Console** (users, accounts, default categories).
- Added **Vietnamese i18n** synced with user profile settings.

#### Mobile App (Expo / React Native)
- Full mobile app parity: auth flow, Dashboard & analytics, Transactions ledger & quick entry (center tab bar), Accounts & Categories, Budgets & Alerts, Recurring Transactions, Settings (header avatar entry, photo picker avatar upload, security, active sessions), and SePay sync UI.
- Added Valence app icons, animated launch splash, Vietnamese i18n, and Expo EAS Update OTA pipeline with non-blocking in-app update prompts.

### Bug Fixes
- **SePay:** Fixed SePay v2 active flag parsing and JSON parse error logging.
- **Deploy:** Passed SePay environment variables into the app container and targeted the `valence` Cloudflare Worker for frontend deployment.
- **Mobile:** Fixed `-0` currency formatting edge case.
- **Backend:** Allowed Expo web origin (`localhost:8081`) in CORS config.

### Performance & CI/CD
- **Backend:** Optimized cold-start latency, caching, database indexes, and ARM64 Docker configuration.
- **Frontend:** Prefetched route chunks, tuned query `staleTime`, and redirected login directly to the dashboard.
- **CI/CD & Security:** Upgraded pipeline with GHCR, auto-rollback, Flyway, Actuator, Gitleaks (new-commit push scanning), Trivy v0.36.0 (`linux/arm64` scan), CodeQL v4, and grouped Dependabot updates.
