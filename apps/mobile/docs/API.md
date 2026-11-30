# Routly Fleet Mobile - API Integration

## Base Configuration

All API requests go through the `apiClient` singleton (`src/api/client.ts`).

```typescript
import { apiClient } from '@/api';

// GET request
const vehicles = await apiClient.get<PaginatedResponse<Vehicle>>('/v1/vehicles');

// PATCH request
await apiClient.patch('/v1/trips/trip-id', { tripType: 'BUSINESS' });

// With query params
const events = await apiClient.get('/v1/events', {
  params: { vehicleId: 'vehicle-id', limit: 10 }
});
```

The app is a read-and-annotate client: it lists, filters, and updates trip
metadata and preferences. It does not create vehicles, trips, or events.

## Authentication

Better Auth, with the Expo client plugin (`src/lib/auth.ts`). The session is
stored in SecureStore and added to every request as a cookie header:

```
Cookie: <session cookie>
```

Not `Authorization: Bearer`, though the API takes that too — Better Auth is
configured with its `bearer` plugin. React Native has no cookie jar, so
`lib/api.ts` reads the cookie out of Better Auth and sets the header itself.

To skip auth (public endpoints):
```typescript
await apiClient.get('/health', { skipAuth: true });
```

## Date ranges

Every list endpoint names its bounds **`from`** and **`to`**, both ISO
timestamps. There is no `startDate`/`endDate` — sending those means the filter is
dropped and the endpoint answers with everything.

## API Modules

### Vehicles (`src/api/vehicles.ts`)

```typescript
import { vehiclesApi } from '@/api';

// Fleet summary — counts and today's totals in one query
const summary = await vehiclesApi.getSummary();

// List vehicles
const vehicles = await vehiclesApi.getAll({ status: 'moving', limit: 20 });
// Returns: PaginatedResponse<Vehicle>

// Single vehicle — today's figures come back on it, as `todayStats`
const vehicle = await vehiclesApi.getById('vehicle-id');

// Vehicle track (positions over time)
const track = await vehiclesApi.getTrack('vehicle-id', {
  from: '2026-01-01T00:00:00Z',
  to: '2026-01-01T23:59:59Z'
});

// Today's track, from midnight local time
const today = await vehiclesApi.getTodayTrack('vehicle-id');
```

There is no `/stats` endpoint and no `getTodayStats`.

### Events (`src/api/events.ts`)

```typescript
import { eventsApi, notificationsApi } from '@/api';

// List events with filters
const events = await eventsApi.getAll({
  vehicleId: 'vehicle-id',
  from: '2026-01-01T00:00:00Z',
  to: '2026-01-02T00:00:00Z',
  limit: 50
});

// By vehicle, and today
const vehicleEvents = await eventsApi.getByVehicle('vehicle-id');
const todayEvents = await eventsApi.getTodayEvents();

// Notifications — unread is `isRead: false`, not `read: false`
const notifications = await notificationsApi.getUnread();
const { count } = await notificationsApi.getUnreadCount();
await notificationsApi.markAsRead('notification-id');   // → { id, isRead, readAt }
await notificationsApi.markAllAsRead();                 // → { updated }
```

### Trips (`src/api/trips.ts`)

```typescript
import { tripsApi } from '@/api';

// List trips
const trips = await tripsApi.getAll({
  vehicleId: 'vehicle-id',
  from: '2026-01-01T00:00:00Z',
  limit: 20
});

// Single trip — the detail response always carries the track and expenses,
// there is no includeRoute flag
const trip = await tripsApi.getById('trip-id');

// Update classification, category, notes, tags
await tripsApi.update('trip-id', { tripType: 'BUSINESS' });

// Trip summary
const summary = await tripsApi.getSummary(
  '2026-01-01T00:00:00Z',
  '2026-01-31T23:59:59Z',
  'vehicle-id' // optional
);
```

### The rest

`drivers.ts`, `geofences.ts`, `groups.ts`, `eco.ts`, `fuel.ts` and `reports.ts`
follow the same shape: a module per resource over the same client, each with
hooks beside it in `src/hooks/`. `paging.ts` holds the one thing they share —
walking a paginated endpoint to the end, for the screens that need the whole
fleet rather than a page of it.

### Auth (`src/api/auth.ts`)

```typescript
import { authApi } from '@/api';

// User profile (read-only from the app)
const user = await authApi.getMe();

// Preferences — the payload is flat
const prefs = await authApi.getPreferences();
await authApi.updatePreferences({
  notifyInAppSpeeding: true,
  distanceUnit: 'km'
});
```

There is no `PATCH /v1/users/me`: a profile is edited by an administrator in the
web app. Push-token registration endpoints do not exist either.

## React Query Hooks

All API modules have corresponding hooks in `src/hooks/`:

```typescript
import { useVehicle, useVehicleTodayTrack } from '@/hooks';

// In component
const { data: vehicle, isLoading, error, refetch } = useVehicle('vehicle-id');
```

Events: `useVehicleEvents`, `useNotifications`, `useUnreadCount`,
`useMarkAsRead`, `useMarkAllAsRead`.
Trips: `useTrips`, `useTrip`, `useUpdateTrip`.
User: `useCurrentUser`, `useUserPreferences`, `useUpdatePreferences`.

### Query Keys

Queries are namespaced for efficient invalidation. `@/hooks` exports `eventKeys`
and `tripKeys`; the other key factories stay private to their module:

```typescript
import { tripKeys } from '@/hooks';

// Invalidate all trips
queryClient.invalidateQueries({ queryKey: tripKeys.all });

// Invalidate a specific trip
queryClient.invalidateQueries({ queryKey: tripKeys.detail('id') });
```

Mutations invalidate through `queryClient` with their module's key factory.

## Polling Configuration

Every interval and every shared stale time lives in `src/lib/polling.ts`, as
`POLL` and `STALE`. Nothing sets one at a call site.

| Hook | Interval | Stale time |
|------|----------|------------|
| `useWholeFleet` | 60s | 30s |
| `useVehicle` | 30s | 30s |
| `useVehicleTodayTrack` | — | 30s |
| `useEvents`, `useVehicleEvents` | — | 30s |
| `useNotifications` | 60s | 30s |
| `useUnreadCount` | 30s | 30s |
| `useTrips` | — | 60s |
| `useDriver`, `useWholeRoster`, `useSavedReports` | — | 5m |
| `useGeofences`, `useGroups` | — | 10m |
| `useEcoFleet`, `useFuelOverview` and the other analytics | — | 60s |
| `useCurrentUser`, `useUserPreferences` | — | 5m |

The hooks take query parameters, not React Query options — `useVehicle(id)`
has one argument. To poll something faster, change `POLL` in `polling.ts`, where
the change is visible to whoever next asks what this app costs a server.

## Error Handling

API errors are typed (`src/types/api.ts`):
```typescript
interface ApiError {
  message: string;
  code: string;
  statusCode: number;
  details?: Record<string, unknown> | ApiValidationError[];
  errorCode?: string;
  errors?: ApiValidationError[];
}
```

The backend answers RFC 7807 Problem Details; `client.ts` maps it onto the shape
above, taking `message` from `detail` and falling back to `title`.

Handle in components:
```typescript
const { error } = useVehicle('vehicle-id');

if (error) {
  // error is ApiError type
  Alert.alert('Error', error.message);
}
```

## Response Types

### Paginated Response

The envelope is `{ data, pagination }` — **not** `{ data, meta }`.

```typescript
interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
```
