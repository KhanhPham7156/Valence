# Kế hoạch nâng cấp CI/CD Pipeline — Valence Monorepo

Tài liệu này mô tả kế hoạch chi tiết theo 3 giai đoạn (**P0 → P1 → P2**) để nâng cấp pipeline hiện tại ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) lên chuẩn production thực tế cho monorepo **Backend (Spring Boot 4 / Oracle ARM)**, **Frontend (React / Cloudflare Workers)** và **Mobile (Expo / EAS Update)**.

---

## Kiến trúc Pipeline mục tiêu

```mermaid
flowchart LR
    PR["Pull Request / Push"] --> Changes["Detect Changes<br/>(paths-filter)"]
    Changes --> CI_BE["Backend CI<br/>Maven Test + Postgres 16 + Coverage"]
    Changes --> CI_FE["Frontend CI<br/>Lint + Test + Build"]
    Changes --> CI_MB["Mobile CI<br/>Typecheck + Lint + Test"]
    PR --> Sec["Security CI<br/>Gitleaks + Trivy + CodeQL"]

    CI_BE --> Gate["CI Gate<br/>(Required Check)"]
    CI_FE --> Gate
    CI_MB --> Gate
    Sec --> Gate

    Gate -->|"PR"| Preview["PR Preview<br/>CF Preview URL / EAS preview"]
    Gate -->|"Push main"| BuildImg["Build & Push Image<br/>GHCR (linux/arm64 + Trivy)"]
    BuildImg --> DeployBE["Deploy Backend<br/>pg_dump -> pull -> up -> Actuator check<br/>Auto-rollback on fail"]
    Gate -->|"Push main"| DeployFE["Deploy Frontend<br/>Cloudflare Workers + Smoke test"]
    Gate -->|"Push main"| DeployMB["Deploy Mobile<br/>EAS Update (production)"]

    DeployBE --> Notify["Notify Status<br/>(Discord / Telegram / Slack)"]
    DeployFE --> Notify
    DeployMB --> Notify
```

---

## Giai đoạn P0 — An toàn Production, Container Registry & Auto-Rollback

**Mục tiêu:** Loại bỏ việc build code trên server production, có cơ chế rollback tự động khi deploy lỗi, backup DB trước khi deploy, và healthcheck chuẩn Actuator.

### P0.1. Thêm Spring Boot Actuator & cấu hình Healthcheck chuẩn
- [`backend/pom.xml`](../backend/pom.xml)
  - Thêm `org.springframework.boot:spring-boot-starter-actuator`.
- [`backend/src/main/resources/application.yaml`](../backend/src/main/resources/application.yaml)
  - Bật health probes (`management.endpoint.health.probes.enabled: true`), chỉ expose `health` (`management.endpoints.web.exposure.include: health`), và đặt `management.endpoint.health.show-details: never` để không lộ thông tin nội bộ ra ngoài.
- [`backend/src/main/java/com/khanhpham/financetracker/config/SecurityConfig.java`](../backend/src/main/java/com/khanhpham/financetracker/config/SecurityConfig.java)
  - Permit các endpoint `/actuator/health`, `/actuator/health/liveness`, `/actuator/health/readiness`.

### P0.2. Hardening `backend/Dockerfile` & `docker-compose.yml`
- [`backend/Dockerfile`](../backend/Dockerfile)
  - Tạo non-root user (`addgroup -S appgroup && adduser -S -u 10001 -G appgroup appuser`).
  - Tạo sẵn `/app/uploads/avatars` và phân quyền `chown -R appuser:appgroup /app` để không lỗi quyền ghi khi mount volume `uploads_data`.
  - Thêm `USER appuser`.
  - Thêm `HEALTHCHECK` dùng `wget -qO- http://127.0.0.1:8080/actuator/health/readiness || exit 1` (Alpine có sẵn `wget`, không cần cài thêm `curl`).
- [`docker-compose.yml`](../docker-compose.yml)
  - Chuyển service `app` sang hỗ trợ `image: ${BACKEND_IMAGE:-ghcr.io/<owner>/finance-tracker-backend:latest}` (vẫn giữ `build:` làm fallback cho dev local).
  - Thêm `healthcheck` cho service `app` kiểm tra `/actuator/health/readiness`.

### P0.3. Build & Push Docker Image (`linux/arm64`) lên GHCR trong CI
- [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)
  - Thêm job `build-backend-image` (chạy trên `ubuntu-24.04-arm` nếu repo public, hoặc `ubuntu-latest` + QEMU/Buildx nếu repo private).
  - Dùng `docker/login-action` đăng nhập `ghcr.io` bằng `GITHUB_TOKEN` (cấp `packages: write` riêng cho job này).
  - Dùng `docker/build-push-action` với GitHub Actions cache (`cache-from: type=gha`, `cache-to: type=gha,mode=max`), gắn 2 tag:
    - `ghcr.io/<owner>/finance-tracker-backend:<github.sha>`
    - `ghcr.io/<owner>/finance-tracker-backend:latest`

### P0.4. Nâng cấp `deploy-backend` (Pre-deploy DB Backup + Pull Image + Auto-Rollback)
- [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)
  - Thay `StrictHostKeyChecking=accept-new` bằng `ORACLE_KNOWN_HOSTS` secret (tạo `~/.ssh/known_hosts` + `StrictHostKeyChecking=yes`).
  - Quy trình chạy trên Oracle ARM VPS:
    1. **Lưu lại image đang chạy:** `PREV_IMAGE=$(docker inspect --format='{{.Config.Image}}' finance-tracker-app 2>/dev/null || true)`.
    2. **Pre-deploy DB backup:** chạy `docker exec finance-tracker-db pg_dump -U "$DB_USERNAME" "$POSTGRES_DB" | gzip > "$BACKUP_DIR/pre-deploy-${SHA}.sql.gz"` và giữ tối đa 10 bản backup gần nhất.
    3. **Pull image mới:** `BACKEND_IMAGE="ghcr.io/...:${SHA}" docker compose pull app && docker compose up -d --no-build --remove-orphans app`.
    4. **Readiness check:** poll `http://127.0.0.1:${APP_PORT}/actuator/health/readiness` tối đa 90s.
    5. **Auto-rollback nếu fail:** nếu timeout/lỗi, in 80 dòng log cuối -> tự động chạy lại `BACKEND_IMAGE="$PREV_IMAGE" docker compose up -d --no-build app` -> verify lại bản cũ lên thành công -> `exit 1` để báo job fail.

### P0.5. Tối ưu độ ổn định & tiết kiệm tài nguyên CI
- [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)
  - Thêm `concurrency` ở cấp workflow:
    ```yaml
    concurrency:
      group: ci-${{ github.workflow }}-${{ github.ref }}
      cancel-in-progress: ${{ github.event_name == 'pull_request' }}
    ```
  - Thêm `timeout-minutes: 15` cho các job `backend`, `frontend`, `mobile`.
  - Thêm post-deploy smoke test cho `deploy-frontend` (`curl -fsS https://valenceapp.dev`) và `deploy-backend` (`curl -fsS https://api.valenceapp.dev/actuator/health/readiness`).

---

## Giai đoạn P1 — DevSecOps, Chất lượng kiểm thử & PR Preview

**Mục tiêu:** Tự động phát hiện lỗ hổng bảo mật, secret leak, tăng độ tin cậy của test và rút ngắn thời gian chạy CI trên PR.

### P1.1. Tự động cập nhật Dependency & Security Scanning
- **Tạo mới `.github/dependabot.yml`**
  - Cấu hình kiểm tra hàng tuần cho: `maven` (`/backend`), `npm` (`/frontend`), `npm` (`/mobile`), `docker` (`/backend`), và `github-actions` (`/`).
- **Tạo mới `.github/workflows/security.yml`** (chạy trên PR, push `main` và lịch hàng tuần `schedule`):
  - **Gitleaks:** quét secret leak trong git history / PR commits.
  - **Trivy (Filesystem + Container):** quét lỗ hổng `HIGH,CRITICAL` trong dependency và Docker image trước khi deploy (xuất SARIF lên GitHub Security tab).
  - **CodeQL:** phân tích tĩnh (SAST) cho `java-kotlin` và `javascript-typescript`.

### P1.2. Path Filtering cho cả PR + Job `ci-gate`
- [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)
  - Cho phép `changes` chạy trên cả `pull_request` (dùng `dorny/paths-filter` hoặc `git diff origin/main...HEAD`) để chỉ chạy CI của module có thay đổi.
  - Thêm job tổng hợp `ci-gate` (`if: always()`) kiểm tra không có job nào `failure`/`cancelled`, dùng làm **Required Status Check** duy nhất cho Branch Protection trên `main`.

### P1.3. Test Reporting, Coverage & Postgres Service Container
- [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)
  - Thêm `services: postgres:16-alpine` vào job `backend` (khi có integration test kết nối DB thật).
  - Thêm bước publish JUnit test results lên PR Summary (`dorny/test-reporter`).
  - *(Tùy chọn)* Thêm plugin JaCoCo trong [`backend/pom.xml`](../backend/pom.xml) để tạo báo cáo coverage cho backend.

### P1.4. PR Preview cho Frontend & Mobile
- **Frontend ([`frontend/wrangler.jsonc`](../frontend/wrangler.jsonc) & [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)):**
  - Bật `"preview_urls": true` (hoặc dùng `wrangler versions upload`) cho PR có sửa `frontend/`, comment link preview lên PR để review UI trước khi merge.
- **Mobile ([`mobile/eas.json`](../mobile/eas.json) & [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)):**
  - Thêm bước kiểm tra nếu `mobile/app.json` hoặc native dependencies thay đổi thì cảnh báo trên PR (không thể chỉ dùng OTA mà cần EAS Build).
  - Hỗ trợ `workflow_dispatch` hoặc PR label để đẩy OTA lên channel `preview` (đã có sẵn trong [`mobile/eas.json`](../mobile/eas.json)) trước khi lên `production`.

---

## Giai đoạn P2 — Observability, Zero-Downtime & Release Automation

**Mục tiêu:** Triển khai không gián đoạn, giám sát trạng thái deploy tức thời và chuẩn hóa quy trình phát hành.

1. **Thông báo deploy (Notification):**
   - Thêm bước gửi webhook tới Discord / Telegram / Slack khi deploy production thành công hoặc thất bại (kèm commit SHA, tác giả, link workflow run).
2. **Zero-Downtime Deployment cho Backend:**
   - Thiết lập blue-green container (`app-blue` / `app-green`) phía sau reverse proxy (Caddy/Nginx trên Oracle ARM), chuyển traffic sau khi container mới pass `/actuator/health/readiness` rồi mới dừng container cũ.
3. **Database Migration chuẩn hóa (Flyway):**
   - Thay `hibernate.ddl-auto: update` trong [`backend/src/main/resources/application.yaml`](../backend/src/main/resources/application.yaml) bằng Flyway (`ddl-auto: validate`) để kiểm soát thay đổi schema an toàn, có thể verify migration ngay trong CI trước khi deploy.
4. **Release Automation:**
   - Thêm `release-please` để tự động bump version, sinh `CHANGELOG.md` và tạo GitHub Release theo Conventional Commits.

---

## Checklist chuẩn bị trước khi triển khai

### 1. Trên GitHub Repository Settings (`Settings → Secrets and variables → Actions`)
- [ ] **`ORACLE_KNOWN_HOSTS` (khuyến nghị cho P0):** Chạy lệnh sau ở máy local và copy output dán vào secret `ORACLE_KNOWN_HOSTS`:
  ```bash
  ssh-keyscan -H <ORACLE_HOST>
  ```
- [ ] **GitHub Packages (GHCR) permissions:** Vào `Settings → Actions → General → Workflow permissions`, đảm bảo Actions được phép cấp quyền `packages: write` trong workflow.
- [ ] **Nếu repo là Private (chỉ cần khi private):** Tạo Personal Access Token (Classic hoặc Fine-grained) có quyền `read:packages` (hoặc dùng `GITHUB_TOKEN` truyền qua stdin khi deploy) để Oracle VPS `docker pull` được image từ `ghcr.io`.
- [ ] **Nếu bật Notification (P2):** Chuẩn bị Webhook URL (`DISCORD_WEBHOOK_URL` hoặc `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`).

### 2. Trên Oracle ARM VPS (chạy 1 lần trước khi deploy P0)
- [ ] **Phân quyền volume `uploads_data` cho non-root user (`UID 10001`):**
  ```bash
  docker run --rm -v valence_uploads_data:/data alpine chown -R 10001:10001 /data
  ```
  *(Kiểm tra đúng tên volume bằng `docker volume ls | grep uploads_data` trước khi chạy).*
- [ ] **Kiểm tra dung lượng đĩa cho thư mục backup DB:** Đảm bảo phân vùng chứa `$HOME/backups/valence` còn trống đủ lưu 10 bản dump `.sql.gz`.

### 3. Xác nhận trước khi code
- [ ] Chọn giai đoạn triển khai: **P0 trước** hay **P0 + P1**.
- [ ] Xác nhận đồng ý thêm dependency `spring-boot-starter-actuator` vào `backend/pom.xml`.
- [ ] Xác nhận repo đang là **public** hay **private**.

---

## Kế hoạch kiểm chứng (Verification Plan)

1. **Backend local & CI:**
   - Chạy `mvn -f backend/pom.xml test` xác nhận toàn bộ unit/integration tests pass sau khi thêm Actuator & cập nhật `SecurityConfig`.
   - Build Docker image local (`docker build -t valence-test ./backend`) và kiểm tra user chạy container là non-root (`docker run --rm --entrypoint id valence-test`) và `HEALTHCHECK` hoạt động.
2. **Workflow syntax & dry-run:**
   - Kiểm tra YAML syntax hợp lệ (`actionlint` hoặc push lên nhánh feature mở PR) để xác nhận `changes`, `backend`, `frontend`, `mobile`, `security` chạy đúng logic.
3. **Deploy & Rollback test:**
   - Sau khi merge `main`, xác nhận: image được push lên GHCR -> file backup `.sql.gz` được tạo trên VPS -> `/actuator/health/readiness` trả về `{"status":"UP"}` -> smoke test domain public pass.
