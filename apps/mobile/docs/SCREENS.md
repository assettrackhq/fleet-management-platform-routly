# Routly Fleet Mobile - Screens Specification

## Navigation Overview

```
Root
├── /                   → Redirect to /live or /login
├── (auth)
│   └── /login          → Login screen
└── (app) - Native tabs
    ├── /live           → Map, with vehicles and drivers in a sheet
    │   ├── /alerts     → Alerts list
    │   ├── /vehicle/[id] → Vehicle detail
    │   ├── /driver/[id]  → Driver detail, and how to reach them
    │   └── /zone/[id]    → Geofence detail
    ├── (timeline)      → Trips and events, in order
    │   └── /[id]       → Trip detail
    ├── (reports)       → Figures, chosen counts and the catalogue
    │   ├── /preset/[id]→ Run a ready-made report
    │   ├── /saved      → Reports saved from the web app
    │   ├── /report/[id]→ Run a saved one, and share it
    │   ├── /fuel       → Fleet fuel, and by vehicle
    │   ├── /fuel-events→ Fills and drains
    │   └── /driving    → Behaviour scores and rankings
    └── /settings       → Settings menu
        ├── /profile    → Account details
        └── /notifications → Notification preferences
```

## What is deliberately not here

The web dashboard has twenty screens; this app has seventeen, and the difference
is a decision rather than a backlog. At a desk a person configures and
analyses; on a phone they check and react, usually about one vehicle or one
driver, usually because something happened.

So the KPI board (a drag-and-drop card builder), vehicle management (forms,
sensor configuration, tracker presets) and the whole admin section (webhooks,
event types and categories, access grants) stay on the web. They are desk work,
and several of them are dangerous to touch by accident.

Two things are here in reduced form. Geofences can be viewed and their traffic
read, but not drawn — a polygon traced with a fingertip is a zone that is wrong
by fifty metres. Reports can be run and shared, but not built: a report is five
controls that belong side by side, and running one somebody already saved is
the half of reporting a phone is genuinely better at.

---

## Auth Flow

### Login Screen (`/(auth)/login`)

**Purpose**: Entry point for unauthenticated users

**Components**:
- The Routly mark (`Logo`), the same geometry as the app icon
- "Routly Fleet" title and tagline
- Email and password fields
- "Sign in" button
- Error banner when the credentials are refused
- Footer: accounts are created by an administrator

**Actions**:
- Tap "Sign in" → `authClient.signIn.email()` → fleet screen

**Data**: the session, from `useAuth()`

---

## Main App (Tab Navigation)

### Live Tab

#### Live map (`/(app)/live/`)

**Purpose**: Fleet overview with vehicle status summary

**Layout**: the map fills the screen and the fleet rides over it in a sheet at
one of three heights — peeking, half, or all but a strip of map.

```
┌───────────────────────────────┐
│               [◎] [▤] [🔔]    │ ← Floating; no title, the map is the content
│                               │
│         MapLibre map          │ ← Full bleed, list fallback on web
│                               │
│ ╭───────────── ▬ ───────────╮ │ ← Grabber; drag between three heights
│ │ Vehicles          9 of 11 │ │
│ │  🟢5   🟡3   🔴2   ⚪1    │ │ ← Tap a count to filter
│ │ [ Search name, plate… ]   │ │
│ │ ┌───────────────────────┐ │ │
│ │ │ 🚗 Truck 1   [Moving] │ │ │
│ │ │    AB-123-CD · FH16   │ │ │
│ │ └───────────────────────┘ │ │
└─┴───────────────────────────┴─┘
```

**Components**:
- Floating controls: locate me, show or hide geofence zones, and alerts with a
  pip when anything is unread
- Map of every located vehicle
- `BottomSheet` holding `FleetSheetHeader` + `VehicleList`
- Status counts, each one a filter
- Search across name, plate, make, model and driver

**Actions**:
- Drag the sheet between its three heights
- Tap a status count → filter the list by it
- Tap a vehicle → the sheet drops away and its detail opens
- Pull to refresh

**Data**: `useFleetFilters()`, which is `useWholeFleet()` (every page of
`/v1/vehicles`, not one) plus the search and status filtering, and
`useWholeRoster()` behind the Drivers segment. Status is derived from each
vehicle's last position via `@routly/shared`; the API does not send a status
field.

#### Alerts (`/(app)/live/alerts`)

**Purpose**: The notifications raised for this user

**Components**:
- Header with the unread count and "Mark all read"
- Filter chips: All / Unread / Critical / Warning / Info
- `NotificationCard`s — title, message, severity, vehicle, unread dot

**Actions**:
- Filter (each filter is a real API query)
- Tap an alert → marks it read, opens its vehicle
- Mark all read
- Pull to refresh

**Data**: `useNotifications()`, `useUnreadCount()`, `useMarkAsRead()`,
`useMarkAllAsRead()`

#### Vehicle Detail (`/(app)/live/vehicle/[id]`)

**Purpose**: Detailed view of a single vehicle

**Components**:
- Map with today's track drawn as a line, and the vehicle on it
- Vehicle card: name, plate, make and model, status, last report, position
- Driver card with a call action
- Today: distance, trips, idling, speeding
- Recent events

**Actions**:
- Show or hide the map
- Call the driver
- View all alerts

**Data**: `useVehicle(id)`, `useVehicleTodayTrack(id)`, `useVehicleEvents(id)`.
The day's figures ride along on the vehicle as `todayStats` — there is no
separate stats endpoint.

#### Driver Detail (`/(app)/live/driver/[id]`)

**Purpose**: One driver, and how to reach them

**Components**:
- Name, contact details, and the vehicle they are on
- `ScoreRing` with their eco score for the period
- Distance, duration and trip count as `StatTile`s
- Their recent trips

**Actions**: call, text or email them — `lib/contact.ts` opens the platform's
own app for each. No editing: a driver record belongs to the web app.

**Data**: `useDriver(id)`, `useEcoDrivers(period)`, `useTrips({ driverId })`

#### Zone Detail (`/(app)/live/zone/[id]`)

**Purpose**: One geofence and its traffic

**Components**:
- Map with the zone drawn on it
- Category, radius or polygon, and what it is for
- Visits and entry/exit events, most recent first

**Actions**: none. A polygon traced with a fingertip is a zone that is wrong by
fifty metres, so zones are drawn in the web app and read here.

**Data**: `useGeofence(id)`, `useGeofenceEvents(id)`, `useGeofenceVisits(id)`

---

### Timeline Tab

#### Timeline (`/(app)/(timeline)/`)

**Purpose**: What happened, in order — trips and events in one feed

**Components**:
- Header with "Timeline" title and the number of entries
- Period filter (Today / 7 days / 30 days / 90 days)
- Type filter: a chip opening a sheet of all twenty kinds, grouped into trips,
  safety, stops and idling, fuel, zones and other. Nothing selected means
  everything
- One list, day by day. Trips keep their card — addresses, classification,
  expenses — and events get a row of their own

**Event row**: the glyph and name, the clock (a range for a span, one time for
an instant), the start and end coordinates where the producer recorded them,
and the figures that type carries — duration, distance, top speed, litres, the
zone. See `lib/eventDetail.ts`, which also explains why a span event is stored
end-first.

**Why trips are not events**: the backend emits TRIP_START and TRIP_END like
anything else, but a trip is also a record with addresses and a detail screen.
Showing both would list every journey three times, so the two trip events are
kept off the feed and the trips stand in for them.

**Trip Card**:
- Time range
- Distance and duration
- Start/End addresses
- Classification badge
- Vehicle info

**Actions**:
- Filter by period
- Filter by type
- Tap trip → Trip detail
- Pull to refresh

**Data**:
- `useTrips(filters)`

#### Trip Detail (`/(app)/(timeline)/[id]`)

**Purpose**: Detailed view of single trip

**Components**:
- Header with "Trip Details" title
- Map with route (native only)
- Trip info card:
  - Date and time range
  - Vehicle and driver
  - Start and end addresses, when geocoding has caught up
  - Type (tap to classify)
- Statistics card: distance, duration, average and max speed
- Expenses, when the trip has any

**Actions**:
- Classify the trip (business / personal / commute / unclassified)
- Navigate back

**Data**: `useTrip(id)` — the detail endpoint carries the track and expenses —
and `useUpdateTrip()`

---

### Reports Tab

#### Hub (`/(app)/(reports)/`)

**Purpose**: The period against the one before it, what this fleet watches, and
the reports it can run

**Components**:
- Period filter governing the whole screen (Today / 7 / 30 / 90 days)
- `FleetTotals`: four figures — fuel, distance, driving score, drains — each
  with its change against the previous window, and fuel per day underneath
- `EventWidgets`: a row of counts the reader chooses, one per event type,
  picked through the same sheet the timeline uses and kept in the settings
  store. Counts that should not happen are drawn in the danger colour
- "Needs attention": the vehicles with drains or a falling score
- `PresetCatalogue`: the fifteen ready-made reports, by category, each opening
  `/preset/[id]` where it is run for a period and shared as CSV
- Links into the screens below

**Actions**: tap a figure or a link to the screen behind it; pull to refresh

**Data**: `useFuelOverview(range)`, `useEcoFleet(range)`, `useAttention()`.
The comparison window comes from `lib/range.ts`, which is also what the tests
guard: a previous window that overlaps the current one makes every percentage
on these screens wrong.

#### Fuel (`/(app)/(reports)/fuel`)

Fleet consumption for the period, per day and per vehicle, with cost when the
backend has prices. A vehicle row opens its own fuel history.
**Data**: `useFuelOverview`, `usePeriodOptions`

#### Fuel Events (`/(app)/(reports)/fuel-events`)

Fills and drains as a list, filtered by period. A drain is what the overview's
"needs attention" is pointing at.
**Data**: `useFuelEvents`

#### Driving (`/(app)/(reports)/driving`)

The fleet's eco score, what pulled it down (`ComponentBars`, worst first), and
rankings by driver and by vehicle.
**Data**: `useEcoFleet`, `useEcoDrivers`, `useEcoVehicles`

#### Saved reports (`/(app)/(reports)/saved`, `/report/[id]`)

Saved reports, run for a period and shared as CSV. Reports are built in the web
app: five controls that belong side by side. Running one somebody already saved
is the half of reporting a phone is genuinely better at. The table is capped at
`REPORT_TABLE_MAX_ROWS` on screen; the export carries everything.
**Data**: `useSavedReports`, `useGenerateReport`, `shareReportCsv`

---

### Settings Tab

#### Settings Menu (`/(app)/(settings)/`)

**Purpose**: App settings and user account

**Layout**:
```
┌─────────────────────────────┐
│ Settings                      │
├─────────────────────────────┤
│ ┌─────────────────────────┐ │
│ │ 👤 Signed-in user       │ │ ← From the session
│ │    user@company.com     │ │
│ │    ADMIN                │ │
│ └─────────────────────────┘ │
├─────────────────────────────┤
│ Account                       │
│   Profile                   > │
│   Notifications             > │
├─────────────────────────────┤
│ Preferences                   │
│   Appearance         System > │
│   Units          Kilometres > │
│   Language          English > │
├─────────────────────────────┤
│ About                         │
│   Version 1.0.0               │
├─────────────────────────────┤
│        [ Sign Out ]           │
└─────────────────────────────┘
```

**Components**:
- User info card
- Account section (Profile, Notifications links)
- Preferences section: Appearance, Units, Language
- About section with the version
- Sign Out button

**Actions**:
- Navigate to Profile/Notifications
- Appearance, Units and Language each open a picker sheet
- Sign out, which asks for confirmation first. In a demo build it reads "Leave
  demo": warning about a password would describe an account the viewer does not
  have

**Data**:
- `useCurrentUser()`
- `useSettingsStore()`

#### Profile (`/(app)/(settings)/profile`)

**Purpose**: Show the signed-in account

**Components**:
- Avatar (initial)
- Name, email, organization — all read-only
- A line saying an administrator manages them in the web app

**Actions**: none. The API has no route for editing a profile; the screen used
to offer a Save button that returned 404 every time.

**Data**: `useCurrentUser()`

#### Notifications (`/(app)/(settings)/notifications`)

**Purpose**: Which events raise a notification, and whether they also arrive by
email

**Components**:
- In-app section: one switch per category
- Email section: one switch per category

**Actions**: flip a switch. It saves immediately — there is no Save button,
because there is nothing to batch.

This screen used to offer push, email and SMS switches, a severity threshold and
a Save button. None of them did anything: it read a preferences shape the API
does not return, wrote one the API rejects, and push and SMS have no delivery
path at all. What it shows now is exactly what the server can act on — one flat
boolean per channel and category, `notifyInAppSpeeding` and its siblings.

**Data**:
- `useUserPreferences()`
- `useUpdatePreferences()` mutation

---

## UI States

### Loading
- Lists and detail screens: skeleton cards the shape of what is coming
  (`ListPlaceholder`). Nothing in the app shows a bare centred spinner.
- Pull to refresh: the platform indicator

### Empty
- Centered icon and message
- Optional action button
- Example: "No trips found" with time filter suggestion

### Error
- Error message display
- Retry button
- Pull to refresh available

### Offline
- Banner at the top: "You're offline", over every screen including sign-in
- Whatever the cache held is displayed — it is written to disk, so this survives
  a cold start in a dead spot
- No write queue. A change made offline fails and is not retried

---

## Responsive Behavior

Every screen asks `useLayout()` rather than deciding at author time. The
breakpoint is width, not device class: a phone held sideways and a small tablet
held upright are the same problem.

### Phone (under 640pt)
- One column; the fleet list rides over the map in a sheet
- Two figures across a row of stats

### Tablet, or a phone turned sideways (640pt and up)
- The fleet list stands beside the map instead of over it
- Reading columns are capped at 640pt and centred, so a card on a 13-inch iPad
  is not a metre-wide strip with one line of text in it
- Four figures across a row, where each still has room for one

### Large text
- Independently of width: at the accessibility text sizes a stat row drops to
  one figure, and a metric stacks its change chip under its figure. See the
  Type section of [DESIGN.md](./DESIGN.md).

### Web
- Same layout, same breakpoints; there is no fixed-width container
- MapLibre is native-only, so the map is replaced by a vehicle list. The web
  target is for looking at screens quickly, not a third client
