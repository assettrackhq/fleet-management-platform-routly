# Routly Fleet Mobile - Architecture

## Overview

Routly Fleet Mobile is a React Native application built with Expo for real-time fleet monitoring. It gives fleet managers live vehicle tracking, alerts, trips and the day's figures.

Its API client and response types come from `@routly/sdk`, generated from the backend OpenAPI contract — so a field cannot quietly mean one thing here and another there.

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Expo SDK 57 (React Native 0.86, React 19) |
| Router | Expo Router v6 (file-based routing) |
| Styling | NativeWind v4 + Tailwind CSS v3 |
| State | TanStack Query v5 (server) + Zustand (user preferences) |
| API client and response types | `@routly/sdk`; domain rules and enums from `@routly/shared` |
| Maps | MapLibre Native (native) / list fallback (web) |
| Auth | Better Auth (email + password, same accounts as the web app) |
| Notifications | None. Alerts are polled from the API and read in the app |
| Storage | expo-secure-store (session) + a small preferences cache |

## Directory Structure

```
apps/mobile/
├── app/                      # Expo Router pages
│   ├── _layout.tsx           # Root layout: providers, the offline banner
│   ├── index.tsx             # Entry redirect
│   ├── (auth)/               # Unauthenticated
│   │   ├── _layout.tsx
│   │   └── login.tsx
│   └── (app)/                # Authenticated
│       ├── _layout.tsx       # NativeTabs: live, timeline, reports, settings
│       ├── live/             # Live tab: the map, and what hangs off it
│       │   ├── _layout.tsx
│       │   ├── index.tsx     # Map with the fleet sheet over it
│       │   ├── alerts.tsx
│       │   ├── vehicle/[id].tsx
│       │   ├── driver/[id].tsx
│       │   └── zone/[id].tsx
│       ├── (timeline)/       # Timeline tab: trips and events, in order
│       │   ├── _layout.tsx
│       │   ├── index.tsx
│       │   └── [id].tsx
│       ├── (reports)/        # Reports tab
│       │   ├── _layout.tsx
│       │   ├── index.tsx     # Figures, chosen counts, the catalogue
│       │   ├── fuel.tsx
│       │   ├── fuel-events.tsx
│       │   ├── driving.tsx
│       │   ├── reports.tsx
│       │   └── report/[id].tsx
│       └── (settings)/       # Settings tab
│           ├── _layout.tsx
│           ├── index.tsx
│           ├── profile.tsx
│           └── notifications.tsx
├── src/
│   ├── api/                  # One module per resource, using typed SDK calls
│   │   ├── client.ts         # SDK configuration: session cookie and 401 revalidation
│   │   ├── auth.ts  vehicles.ts  events.ts  trips.ts
│   │   ├── drivers.ts  geofences.ts  groups.ts
│   │   └── eco.ts  fuel.ts  reports.ts  paging.ts
│   ├── components/
│   │   ├── ui/               # Button, Card, Badge, StatTile, ScreenHeader…
│   │   ├── map/              # FleetMap, layers, camera, basemap, web fallback
│   │   ├── vehicles/         # VehicleCard, VehicleList, the fleet sheet
│   │   ├── drivers/ events/ notifications/ trips/ geofences/
│   │   ├── insights/ fuel/   # Metric, Delta, attention list, fuel rows
│   │   ├── charts/           # BarSeries, ScoreRing, ComponentBars
│   │   └── settings/
│   ├── design/               # Colours, layout, the stat grid, tone, stack
│   ├── hooks/                # useVehicles, useEvents, useFleetFilters, …
│   ├── i18n/                 # Locales; UI strings never live in a component
│   ├── lib/                  # Utilities
│   │   ├── auth.ts           # Better Auth client (keychain-backed)
│   │   ├── api.ts            # External JSON documents (basemap styles)
│   │   ├── polling.ts        # The shared polling table, re-exported
│   │   ├── queryPersister.ts # The cache that survives a cold start
│   │   ├── vehicle.ts  event.ts  change.ts  range.ts  share.ts
│   │   └── format.ts  haptics.ts  storage.ts  config.ts  contact.ts
│   ├── mocks/                # The demo fleet, behind EXPO_PUBLIC_DEMO
│   ├── providers/            # Auth, Query, Theme
│   ├── stores/
│   │   └── settingsStore.ts  # Theme, language, units, push — the user's choices
│   ├── tw/                   # NativeWind component wrappers
│   ├── types/                # TypeScript types
│   └── global.css            # Tailwind styles
├── scripts/                  # build-icons.mjs, apply-aso.sh
└── docs/                     # Documentation
```

## State Management

### Server State (TanStack Query)
- All API data managed through TanStack Query v5
- Automatic caching, background refetching, stale-while-revalidate
- Query keys namespaced by resource type

```typescript
// Query key factory pattern
export const vehicleKeys = {
  all: ['vehicles'] as const,
  lists: () => [...vehicleKeys.all, 'list'] as const,
  list: (filters: VehicleFilters) => [...vehicleKeys.lists(), filters] as const,
  details: () => [...vehicleKeys.all, 'detail'] as const,
  detail: (id: string) => [...vehicleKeys.details(), id] as const,
};
```

### Global State (Zustand)
- **settingsStore**: theme, language, units and push — what the user chose on
  this device, not what the server said

Server data lives in React Query alone. An earlier `vehicleStore` mirrored every
response into a second cache that nothing read, and an `authStore` held tokens
that Better Auth now keeps in the keychain; both are gone. The settings store
held more than preferences for a while — the offline flag, the reports screen's
widget selection, and the unit formatters every screen called — and each of
those has moved to where the layering says it belongs: connectivity beside the
query client, `useWidgetTypes` in the Reports screen that owns it, and
`useUnitFormatters` in `src/hooks`, which reads the units from the store
without subscribing its callers to the rest of it.

Polling intervals are not chosen here at all. They are `@routly/shared` —
the web app's intervals, read directly — with a test beside them that fails if
the app ever goes back to its own literals.

### Local State (React)
- Form inputs
- UI state (modals, filters)
- Component-specific state

## Data Flow

```
User Action
    ↓
Custom Hook (useVehicles, useEvents, etc.)
    ↓
TanStack Query (caching, deduplication)
    ↓
API Client (src/api/client.ts)
    ↓
Backend API (EXPO_PUBLIC_API_URL)
    ↓
Response → Query cache updated → Component re-renders
```

## Authentication Flow

### Signing in
1. App launches → Better Auth reads its session from the keychain
2. Valid session → straight to the fleet screen
3. No session → login screen (email and password)
4. Sign-in posts to `/api/auth/sign-in/email`
5. The session cookie is stored in SecureStore by the Expo plugin
6. `authClient.useSession()` publishes the user to the whole app
7. Sign-out clears the keychain entry and returns to the login screen

Accounts are invite-only: an administrator creates them in the web app, and
the mobile app has no sign-up or self-service password reset.

## Polling Strategy

Every interval is named in `src/lib/polling.ts` and nowhere else — and that
file names nothing itself: it re-exports the table from `@routly/shared`, which
is the web app's intervals written down once. Two clients polling the same
endpoints at different rates make capacity impossible to reason about, and the
mobile app had drifted to the faster side of every one of them.

| Data | Interval | Stale time |
|------|----------|------------|
| Fleet summary, vehicle list | 60s | 30s |
| One vehicle being watched | 30s | 30s |
| Today's events | 60s | 30s |
| Notification feed | 60s | 30s |
| Unread badge | 30s | 30s |

`staleTime` is shorter than the interval on purpose: a screen reopened between
two polls asks once rather than showing a minute-old position as current.

Nothing polls while the app is in the background. `QueryProvider` wires
`focusManager` to `AppState`, without which React Query considers a phone in a
pocket permanently focused — around 3,000 requests overnight for a screen
nobody is looking at.

## Offline Support

### Storage
- **SecureStore** (native): the Better Auth session
- **localStorage** (web): the session
- **The file system** (`lib/queryPersister.ts`): the React Query cache on
  device, `localStorage` on web — the same split `lib/storage.ts` uses

### Cached data

Every query that settled successfully, written to disk by
`PersistQueryClientProvider` and restored on the next cold start. It is not a
hand-picked list — whatever the app had is what it opens on. A day is the
ceiling: older than that and the positions are not worth showing even with a
label on them.

### Behaviour
1. On network loss → `OfflineBanner` over every screen, including sign-in,
   where a refused password and a dead connection otherwise look identical.
2. Pull-to-refresh always attempts a network request.
3. There is no write queue. A mutation made offline fails and is not retried
   (`mutations: { retry: false }`), and the writes this app makes — classifying
   a trip, marking a notification read, generating a report, saving preferences
   — are each one tap to repeat.

## Navigation Structure

```
Root Stack (app/_layout.tsx)
├── index → Redirect to /live or /login
├── (auth) - Stack
│   └── login
└── (app) - NativeTabs
    ├── fleet - Stack (initialRouteName)
    │   ├── index (map + fleet sheet)
    │   ├── alerts
    │   ├── vehicle/[id]
    │   ├── driver/[id]
    │   └── zone/[id]
    ├── (timeline) - Stack
    │   ├── index (trips and events, in order)
    │   └── [id] (Trip detail)
    ├── (reports) - Stack
    │   ├── index (figures, chosen counts, the catalogue)
    │   ├── preset/[id]
    │   ├── saved
    │   ├── report/[id]
    │   ├── fuel
    │   ├── fuel-events
    │   └── driving
    └── (settings) - Stack
        ├── index (Settings menu)
        ├── profile
        └── notifications
```

## Platform-Specific Code

### Maps
- **Native (iOS/Android)**: MapLibre GL Native with full features
- **Web**: Fallback component with vehicle list (no map)

Split by file extension, so the web bundle never resolves the native module:

```typescript
// FleetMap.native.tsx — Metro picks this on iOS and Android
import { Camera, Map as MapView, NativeUserLocation } from '@maplibre/maplibre-react-native';

// FleetMap.tsx — the web build
export function FleetMap(props: FleetMapProps) {
  return <WebMapFallback {...props} />;
}
```

### Storage
- **Native**: expo-secure-store (encrypted)
- **Web**: localStorage (fallback)

```typescript
// storage.ts
const isWeb = Platform.OS === 'web';

async getItem(key: string) {
  if (isWeb) return localStorage.getItem(key);
  return await SecureStore.getItemAsync(key);
}
```

## Performance Considerations

1. **List Virtualization**: `FlatList` for the lists that grow with the
   fleet — vehicles, trips, notifications. The short fixed ones (the driver
   roster inside a sheet, the four rows of "needs attention") map their
   children, because a virtualised list of six rows costs more than it saves
2. **Platform files**: MapLibre only resolved on native (`FleetMap.native.tsx`)
3. **Query Deduplication**: TanStack Query prevents duplicate requests
4. **Memoization**: useCallback/useMemo for expensive operations
5. **Code Splitting**: Expo Router handles automatic splitting

## Security

1. **Session Storage**: SecureStore on native (encrypted keychain/keystore)
2. **API Auth**: the session cookie travels with every `/v1/*` request, as a
   `Cookie` header — React Native has no cookie jar, so `api/client.ts` reads the
   value from Better Auth and sets the header itself
3. **No Sensitive Logging**: session data and user data never logged
4. **Expiry**: an API 401 revalidates Better Auth’s session atom without its cookie cache, so `AuthProvider` observes expiry. Writes are never replayed automatically.
5. **Transport**: mobile configures the SDK without a fixed timeout, preserving its existing behavior. Caller cancellation remains available; SDK signal composition has fallbacks for Hermes.
