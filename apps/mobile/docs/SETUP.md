# Routly Fleet Mobile - Setup Guide

## Prerequisites

- Node.js 26 (the workspace requires `>=26.0.0 <27.0.0`)
- pnpm 9+ (`packageManager` pins 9.15.0)
- Xcode 26+ for iOS. The app adopts the UIScene life cycle, which an app built
  against the iOS 26 SDK or newer must do and an older Xcode does not offer
- Android Studio, for Android

## Installation

### 1. Install dependencies

From the monorepo root (`routly/`):
```bash
pnpm install
```

Or from the mobile directory:
```bash
cd routly/mobile
pnpm install
```

### 2. Configure environment variables (optional)

```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```env
# API — the backend this build signs in against
EXPO_PUBLIC_API_URL=http://localhost:3001/api

# Maps (optional). Without a key the app draws OpenFreeMap's Liberty and Fiord,
# which need none — the same basemaps the web app uses.
EXPO_PUBLIC_MAPTILER_KEY=your_maptiler_key
```

**Note**: point `EXPO_PUBLIC_API_URL` at a local backend to develop against it.
Sign-in is email and password against that backend, so use an account created
there — there is no separate identity provider to configure.

### 3. Start development server

**Web (recommended for initial testing)**:
```bash
# From monorepo root
pnpm --filter @routly/mobile run web

# Or using PowerShell (Windows)
cd apps/mobile && npx expo start --web
```

**All platforms**:
```bash
pnpm --filter @routly/mobile start
```

## Running on Devices

### Web Browser
```bash
pnpm --filter @routly/mobile run web
```
Opens at `http://localhost:8081` (or next available port)

### iOS Simulator
```bash
pnpm --filter @routly/mobile run ios
```

### Android Emulator
```bash
pnpm --filter @routly/mobile run android
```

### Physical device

Not through Expo Go. This app has native modules Expo Go does not carry —
MapLibre above all — so it needs a development build:

```bash
pnpm --filter @routly/mobile run ios      # or: run android
```

Run it once with the device connected and the build installs on it. After that
`pnpm --filter @routly/mobile start` is enough: the installed build finds the
dev server on the same network.

## Signing in during development

The app signs in against whatever `EXPO_PUBLIC_API_URL` points at, with the
same email and password as the web app. Accounts are invite-only, so create one
in the web app (or with `pnpm --filter @routly/backend db:seed` locally) before running
the app.

The session lives in the device keychain via `expo-secure-store` and survives a
reload; sign out from Settings to clear it.

## Notifications

There are none to set up, and that is worth stating plainly because it is the
opposite of what a fleet app is assumed to do.

Alerts are polled from `/v1/notifications` while the app is open, shown in the
alerts screen and counted on the Live tab's badge. Nothing is delivered when
the app is closed: there is no notification library in the dependencies,
nothing registers a device token, the API has no route to register one against,
and no server-side sender exists. The setup steps that used to stand here — an
APNs key, a Firebase project, a `google-services.json`, a
`POST /v1/users/me/push-tokens` — described none of this product.

Settings → Notifications configures which categories raise an in-app alert and
which also go out by email. Email is sent by the backend; the app only sets the
preference.

Adding push means building all three parts, starting on the backend.

## Building for Production

There is no `eas.json` and no EAS account behind this project. Releases are
built locally with `xcodebuild` and uploaded with the `asc` CLI —
[Releasing the mobile app](../../docs/docs/mobile/release.md) is the procedure,
including the signing. A fork is free to add EAS instead; nothing here depends on its absence.

```bash
# Generate the native projects. `ios/` and `android/` are gitignored: every
# plist and entitlement comes from app.json, so edit that, not Xcode.
pnpm --filter @routly/mobile run prebuild

# iOS
cd apps/mobile/ios && LANG=en_US.UTF-8 pod install
xcodebuild -workspace Routly.xcworkspace -scheme Routly -configuration Release ...

# Android
cd apps/mobile/android
./gradlew assembleRelease
```

### Demo and live release builds

**A release build is a demo build unless you say otherwise.** The tracked
`apps/mobile/.env.production` sets `EXPO_PUBLIC_DEMO=true`, and Expo loads that
file for every production bundle (not for `expo start`). Such a build opens on
the seeded fleet, skips sign-in and never contacts a backend.

To ship a build that talks to your backend, do one of:

- set `EXPO_PUBLIC_DEMO=false` in `.env.production` (a fork should commit this), or
- pass it on the command: `EXPO_PUBLIC_DEMO=false xcodebuild archive ...` — a
  shell variable wins over the file.

A live build also needs `EXPO_PUBLIC_API_URL`; its fallback is localhost, which
a device cannot reach. Both values are inlined when the bundle is built and
cannot be changed in an installed app.

Check an archive before uploading it: `scripts/check-demo-bundle.sh [path]`
prints which kind it is and exits non-zero for a live build.

## Project Configuration

### app.json
Key configurations:
- `expo.name` - App display name
- `expo.slug` - URL-safe identifier
- `expo.scheme` - Deep link scheme (routly)

The bundle identifier and the Android package are not in `app.json`: they are set
in `app.config.ts`, from `ROUTLY_BUNDLE_ID` (and `ROUTLY_ANDROID_PACKAGE` when the
Android package differs), defaulting to Routly's own `com.assettrack.routly`. A
build for another developer account sets them before `expo prebuild`.

### tsconfig.json
Path aliases:
- `@/*` → `./src/*`

### tailwind.config.js
Custom design tokens and theme configuration.

## Development Commands

```bash
# Start dev server
pnpm --filter @routly/mobile start

# Start with cache clear
pnpm --filter @routly/mobile start -- --clear

# Type checking
pnpm --filter @routly/mobile run type-check

# Tests
pnpm --filter @routly/mobile test

# Generate native projects
pnpm --filter @routly/mobile run prebuild

# Redraw the app icons after editing scripts/build-icons.mjs
pnpm --filter @routly/mobile run build:icons
```

Linting is a workspace command rather than a package one — one Biome config
covers every package at once:

```bash
pnpm lint          # from the monorepo root
```

## Troubleshooting

### Metro Bundler Issues
```bash
# Clear all caches
npx expo start --clear

# Reset Metro cache
rm -rf node_modules/.cache
```

### "Command not found" errors on Windows
Use PowerShell to run expo:
```powershell
cd D:\path\to\routly\mobile
npx expo start --web
```

### iOS Build Errors
```bash
cd apps/mobile/ios
pod deintegrate
pod install --repo-update
```

### Android Build Errors
```bash
cd apps/mobile/android
./gradlew clean
./gradlew assembleDebug
```

### NativeWind styles not applying
1. Check `babel.config.js` passes `jsxImportSource: 'nativewind'` to
   `babel-preset-expo`. NativeWind v4 has no preset of its own — a v2 answer
   that still circulates, and adding one breaks the build.
2. Check `tailwind.config.js` content paths cover the file.
3. Clear the Metro cache: `npx expo start --clear`.
4. If the view is animated, check it is not both `className` and Reanimated-
   driven. Both write `style`, one wins, and the loser is invisible with no
   warning — see `src/tw/animated.tsx` and the test beside it.

### MapLibre Issues on Web
MapLibre only works on native platforms. Web shows a fallback component with vehicle list.

## Environment Variables Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `EXPO_PUBLIC_API_URL` | For a real build | `http://localhost:3001/api` | Backend API base URL. Inlined at build time; there is no remote default |
| `EXPO_PUBLIC_MAPTILER_KEY` | No | - | MapTiler API key. Without it the app draws OpenFreeMap's Liberty and Fiord, which need no key |
| `EXPO_PUBLIC_DEMO` | No | `false` in development, `true` in release builds (`.env.production`) | `true` serves the seeded Warsaw fleet from `@routly/mocks` and never speaks to a backend. `pnpm --filter @routly/mobile demo` sets it for a dev server; see [Demo and live release builds](#demo-and-live-release-builds) |

## File Structure

```
apps/mobile/
├── app/              # Expo Router pages
├── src/              # Source code
│   ├── api/          # API clients
│   ├── components/   # React components
│   ├── design/       # Colours, layout, the stat grid
│   ├── hooks/        # Custom hooks
│   ├── i18n/         # Locales
│   ├── lib/          # Utilities
│   ├── mocks/        # The demo fleet
│   ├── providers/    # Context providers
│   ├── stores/       # Zustand stores
│   ├── tw/           # NativeWind wrappers
│   └── types/        # TypeScript types
├── assets/images/    # Icons and the splash mark, all generated
├── scripts/          # build-icons.mjs, apply-aso.sh
├── docs/             # Documentation
├── app.json          # Expo configuration
├── babel.config.js   # Babel configuration
├── metro.config.js   # Metro bundler config
├── tailwind.config.js # Tailwind CSS config
└── tsconfig.json     # TypeScript config
```
