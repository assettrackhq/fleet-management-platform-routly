---
title: "Mobile setup"
description: "Install, configure the API URL and run the app on a simulator, device or the web target."
sidebar_position: 2
---

# Mobile setup

## Prerequisites

- Node.js 26 and pnpm 9 (`packageManager` pins 9.15.0), from the monorepo root.
- Xcode 26 or newer for iOS; Android Studio for Android.
- A physical device needs a development build, not Expo Go: the app carries native modules Expo Go does not have, MapLibre above all.

## Configuration

Copy the example file and edit it:

```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
|---|---|---|---|
| `EXPO_PUBLIC_API_URL` | For a real build | `http://localhost:3001/api` | Backend this build signs in against, including the `/api` suffix. Inlined at bundle time; there is no remote default, so a build that omits it fails to connect from a device rather than reaching another server. |
| `EXPO_PUBLIC_MAPTILER_KEY` | No | Unset | MapTiler key for the streets style. Without it the app draws OpenFreeMap styles, which need no key. |
| `EXPO_PUBLIC_DEMO` | No | `false` | `true` serves the seeded fleet from `@routly/mocks` and never contacts a backend. |

## Running

```bash
pnpm --filter @routly/mobile start        # dev server, pick the target in the UI
pnpm --filter @routly/mobile ios          # iOS simulator (or device, installs a dev build)
pnpm --filter @routly/mobile android      # Android emulator
pnpm --filter @routly/mobile web          # browser at http://localhost:8081
pnpm --filter @routly/mobile demo         # dev server with the seeded fleet
```

After installing dependencies or changing styling config, restart with a cleared cache:

```bash
npx expo start --clear
```

## Signing in during development

Sign in with the same email and password as the web app, against the backend `EXPO_PUBLIC_API_URL` points at. Create the account in the web app first (or seed the backend with `pnpm --filter @routly/backend db:seed`); accounts are invite-only. The session survives reload; sign out from Settings to clear it.

## Notifications

There is nothing to set up. No notification library is in the dependencies, no device token is registered, and the API has no push sender. Alerts arrive by polling while the app is open. Settings → Notifications chooses which categories raise an in-app alert and which also go out by email; the backend sends the email.

## Building native projects

`ios/` and `android/` are generated and gitignored. Edit `app.json`, not the Xcode project:

```bash
pnpm --filter @routly/mobile run prebuild
```

Run `pod install` with `LANG=en_US.UTF-8`, or the install fails with an encoding error. `babel.config.js` passes `jsxImportSource: 'nativewind'` to `babel-preset-expo`; `metro.config.js` adds the workspace root to `watchFolders` so Metro resolves `@routly/shared` from outside the folder.

## Source files

- `apps/mobile/docs/SETUP.md`
- `apps/mobile/.env.example`
- `apps/mobile/.env.production`
- `apps/mobile/package.json`
- `apps/mobile/app.json`
- `apps/mobile/babel.config.js`
- `apps/mobile/metro.config.js`
- `apps/mobile/tailwind.config.js`
- `apps/mobile/docs/API.md`

## Related

- [Mobile app overview](./overview.md)
- [Releasing the mobile app](./release.md)
- [Demo mode](../getting-started/demo-mode.md)
