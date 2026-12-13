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
```

## Structure

```text
mobile/src
├── app/          # Expo Router screens and layouts ((auth), (tabs))
├── components/   # Shared UI primitives
├── constants/    # Theme tokens and environment config
├── features/     # Domain modules (auth, dashboard, transactions, accounts, budgets, categories, settings)
├── hooks/        # Shared React hooks
├── lib/          # API client, money helpers, secure storage (to be added)
├── stores/       # Client state stores (to be added)
└── types/        # Shared API, pagination, and money types (to be added)
```

## Environment

Copy `.env.example` to `.env.local` and adjust `EXPO_PUBLIC_API_BASE_URL` for your emulator or physical device.
