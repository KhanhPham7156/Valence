# Valence Mobile

Expo + React Native (TypeScript) mobile client for **Valence**, sharing the Spring Boot `/api/v1` backend in `backend/`.

## Commands

Run from repo root with `--prefix mobile` or inside `mobile/`:

```bash
npm --prefix mobile run start       # Start Expo dev server
npm --prefix mobile run android     # Open on Android emulator/device
npm --prefix mobile run ios         # Open on iOS simulator/device
npm --prefix mobile run typecheck   # TypeScript typecheck
npm --prefix mobile run lint        # Expo ESLint
npm --prefix mobile run test        # Node unit tests
```

## Structure

```text
mobile/src
├── app/          # Expo Router screens and layouts ((auth), (tabs), modals)
├── components/   # Shared UI primitives (Button, Card, Input, Toast, etc.)
├── constants/    # Theme tokens and environment config
├── features/     # Domain modules (auth, dashboard, transactions, accounts, bank-sync, budgets, categories, recurring, settings)
├── hooks/        # Shared React hooks (including useAppUpdate / useAppUpdateCore for OTA updates)
├── lib/          # API client (JWT refresh), decimal.js money helpers, QueryClient, secure storage
├── stores/       # Client state stores (authStore, themeStore, toastStore)
└── types/        # Shared API, pagination, domain, and money types
```

## Environment

Copy `.env.example` to `.env.local` and adjust `EXPO_PUBLIC_API_BASE_URL` for your emulator or physical device. Production builds and OTA bundles target `https://api.valenceapp.dev/api/v1`.

## EAS Build & OTA Updates (`expo-updates`)

- **Linked EAS Project:** `@khanhpham7156s-team/valence` (`projectId: e52c1a0b-c1ef-498a-84b1-aa3042ad2877`, updates URL `https://u.expo.dev/e52c1a0b-c1ef-498a-84b1-aa3042ad2877`).
- **Channels (`mobile/eas.json`):** `development`, `preview`, and `production`.
- **Update & Runtime Policy (`mobile/app.json`):**
  - `runtimeVersion: { "policy": "appVersion" }` ties OTA compatibility to `expo.version`.
  - `updates.enabled: true`, `checkAutomatically: "ON_LOAD"`, and `fallbackToCacheTimeout: 0` start cold launches immediately from the cached bundle while fetching new updates in the background.
  - `useAppUpdate` checks for updates on mount and foreground resume (`background -> active`), silently downloads available updates, and shows a persistent **Update ready** toast with a **Restart now** action (or applies automatically on the next cold launch).

### Prerequisites (First-Time Setup)

1. Install a native binary built with `expo-updates` on target devices:
   ```bash
   npx --prefix mobile eas-cli build --profile production --platform android
   ```
2. Ensure the `production` channel is linked to the `production` branch. The first `eas build --profile production` links them automatically, or you can link explicitly beforehand:
   ```bash
   npx --prefix mobile eas-cli channel:edit production --branch production
   ```
   *(If the channel does not exist yet, create it with `eas channel:create` first.)*

### OTA-Eligible vs. Native-Rebuild-Required Changes

- **OTA-eligible (`eas update`):** JavaScript/TypeScript logic, React Native UI components, API client updates, styling/copy, and static JS-bundled assets.
- **Native rebuild required (`eas build`):** Installing/upgrading libraries with native code, Expo SDK upgrades, changing native `app.json` configuration (icon, splash, permissions, URL scheme, `expo-updates` settings), or bumping `expo.version` (which advances `runtimeVersion` so older binaries never download incompatible JS bundles).

### Manual Publish & Rollback

```bash
# Publish a production OTA update manually (from mobile/ or with --prefix mobile)
npx eas-cli update --branch production --environment production --auto --non-interactive

# Roll back immediately to a previous working update group without waiting for a Git revert
npx eas-cli update:republish --group <previous-working-group-id>
```
