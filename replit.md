# القرآن والأذكار — Quran & Azkar App

A full-featured Islamic mobile app (Expo / React Native) with Quran reading, azkar, prayer times, Qibla compass, khatma tracking, and athan notifications. Backed by an Express API with PostgreSQL.

## Run & Operate

- `pnpm --filter @workspace/mobile run dev` — run the Expo dev server (Replit preview)
- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo SDK 54 + React Native 0.81.5, expo-router 6, New Architecture enabled
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/mobile/` — Expo React Native app
- `artifacts/mobile/app/` — expo-router screens (file-based routing)
- `artifacts/mobile/app/(tabs)/` — bottom tab navigator screens
- `artifacts/mobile/components/` — shared UI components
- `artifacts/mobile/context/` — React context providers (AppContext etc.)
- `artifacts/mobile/hooks/` — custom hooks
- `artifacts/api-server/src/` — Express API server
- `lib/db/` — Drizzle ORM schema + migrations
- `lib/api-spec/` — OpenAPI spec (source of truth for API contracts)

## Architecture decisions

- **New Architecture enabled** (`newArchEnabled: true` in app.json) — all native modules must support TurboModules/Fabric.
- **expo-glass-effect / NativeTabs are iOS-only** — loaded via lazy `require()` with `Platform.OS === 'ios'` guard so Android never touches these native modules.
- **react-native-reanimated 4.x** — requires `react-native-worklets/plugin` in `babel.config.js` (worklet transform). This is added; do not remove it.
- **Single expo version** — `expo` must appear only once in `package.json` (in `dependencies`). Duplicate entries with different versions cause prebuild to link the wrong native modules.
- **React version pinned to 19.1.0** — Expo SDK 54 requires exactly react@19.1.0; do not upgrade to 19.2.x.

## APK Build (Android)

```bash
# Run these from artifacts/mobile/
npx expo prebuild -p android --clean   # regenerate android/ native project
eas build -p android --profile preview # build APK via EAS
```

Always run `expo prebuild --clean` after any dependency changes before rebuilding the APK.

## Product

- Quran reader with word-by-word audio recitation (multi-CDN reciter system)
- Daily azkar (morning/evening) with tasbeeh counter
- Prayer times based on user location
- Qibla compass using device sensors
- Athan notification scheduling
- Khatma (reading progress) tracking
- Offline Quran download

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After any npm/pnpm dep changes, always run `expo prebuild -p android --clean` before building the APK.
- `expo-glass-effect` and `expo-router/unstable-native-tabs` are iOS 26+ only — never import them at the module level unconditionally; use the lazy require pattern already in `app/(tabs)/_layout.tsx`.
- `react-native-worklets/plugin` babel plugin must stay in `babel.config.js` for Reanimated 4.x to work.
- `react` must stay at exactly `19.1.0` — do not use pnpm overrides to change it.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `.agents/memory/expo-mobile-lessons.md` for additional Expo/RN pitfalls specific to this project
