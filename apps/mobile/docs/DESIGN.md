# Routly Fleet Mobile — Design

What the interface is made of, and why each piece is the way it is. The short
version: the chrome is quiet and the colour is data.

---

## The reference, and where it stops

The look is FleetSight's — the same system the web app was moved onto: a grey
page, white cards with one hairline round them, ink for the main action, pills
for anything you press, and colour kept for what it means. The phone does not
copy the web's layout, only its vocabulary, so a dispatcher who uses both sees
one product.

What is deliberately not monochrome is the data. This app's content is a fleet:
forty rows where the only thing that separates "moving" from "engine on, not
going anywhere" is a colour. Green, amber, red and grey are the data, and
scanning them is the whole point of the screen.

So: **neutral chrome, semantic colour.** Anything structural — bars, cards,
sheets, dividers, labels, the main button — is a neutral. Colour appears only
where it means something: vehicle status, alert severity, and the accent on
something that is a link or a selection.

---

## Colour

Defined in `tailwind.config.js` for anything styled with a class, and in
`src/design/colors.ts` for the places that must be a value rather than a class
name — a switch's track, a vector icon's fill, a map layer's paint, the sheet
library's background. Components read the values through `usePalette()`, which
returns the set for the current theme. The two files have to agree; a colour
that exists in only one of them is how two halves of a screen end up not quite
the same grey.

NativeWind on native has no CSS custom properties and no theme swap, so where
the web redefines a token per theme, this app names a real shade and gives it a
`dark:` partner. The values are FleetSight's (`packages/tokens/tokens.json`).

**`surface-*`** is the neutral ramp, true grey with no cast — a blue-tinted grey
beside an amber vehicle and a green one reads as a fourth hue. Three half-steps
exist because a role sits between Tailwind's usual stops: `550` for the light
secondary text, `750` and `850` for the dark hairline and card.

| Role | Light | Dark | `Palette` key |
|------|-------|------|---------------|
| Page | `surface-100` #f2f2f2 | `surface-950` #0f0f0f | `page` |
| Card, sheet | `white` | `surface-850` #1a1a1a | `card` |
| Muted fill (wells, search, selected segment) | `surface-100` | `surface-800` #242424 | `fill` |
| Hairline (card edge, divider) | `surface-200` #e5e5e5 | `surface-750` #303030 | `hairline` |
| Control outline | `surface-300` #d4d4d4 | `surface-700` #424242 | `control` |
| Primary text | `surface-900` #171717 | `surface-100` #f2f2f2 | `text` |
| Secondary text | `surface-550` #606060 | `surface-400` #a1a1a1 | `textSecondary` |
| Ink (main button, selected chip) | `surface-900` | `surface-100` | `ink` / `onInk` |

The edge of a card is the hairline, not a shadow. In dark mode a shadow is
black on near-black and says nothing, so a card that relied on one had no edge
there and the two themes were not the same design.

**Ink and accent are different jobs.** The main action on a screen is ink —
near-black on the light page, near-white on the dark one. The accent,
`primary-600` #0063eb light and `primary-400` #5598f9 dark, is for a link, a
selected checkmark, the active tab and a switch that is on. If a screen's
button and its links are both blue, nothing tells a reader which one acts.

**Signals** never fill a surface; they are text, or a mark, over a 10–15% wash
of themselves:

| Signal | Light | Dark | Chip |
|--------|-------|------|------|
| `success` | 600 #006d23 | 400 #3cc96a | `bg-success-600/10 dark:bg-success-400/15` |
| `warning` | 600 #825200 | 400 #fcb442 | same pattern |
| `danger` | 600 #cd171e | 400 #ff534b | same pattern |
| `info` | 600 #1b69ad | 400 #59aaf8 | same pattern |

The 600s are measured against the white card and the 400s against the dark
one; a wash that light barely moves the ratio, which is why a chip is tinted
rather than filled. `vehicle-*` — moving, idle, parked, offline — comes from
`@routly/shared`, so a vehicle is the same colour here as on the web, and
`src/lib/statusColors.test.ts` fails the build if a shade the code
names is missing from the config. `src/design/palette.test.ts` does the same
for the `Palette` values against the config's scales. `src/design/tone.ts` maps the five tones a
row can carry (critical, warning, success, info, neutral) to a wash and a glyph
colour.

---

## Type

One scale, in iOS terms, in `tailwind.config.js`. Sizes are the platform's own —
body is 17pt, not the web's 16 — and each entry carries its line height. Nothing
should be setting a line height by hand or reaching for `text-2xl`.

| Token | Size | Used for |
|-------|------|----------|
| `text-display` | 34 | Reserved for a screen that is only a number |
| `text-title` | 28 | A tab's root header |
| `text-headline` | 19 | A pushed screen's header, a sheet's title, a stat figure |
| `text-body` | 17 | Row labels, option labels, input text |
| `text-callout` | 16 | Card section headings, button labels |
| `text-subhead` | 15 | Supporting text inside a card, segment labels |
| `text-footnote` | 13 | Header subtitles, metadata |
| `text-caption` | 12 | Timestamps, counts, chips, group headings |
| `text-micro` | 11 | The small chip, nothing else |

FleetSight sets type tight: the larger sizes carry a negative tracking, and the
heaviest weight in the app is `font-semibold` — bold read as shouting next to
the hairlines. Figures that sit in columns take `tabular-nums` so they do not
shimmer as they update.

Those sizes are the reader's floor, not their ceiling. Every one of them is
multiplied by the Dynamic Type setting, so the layout around them has to be
written for text that is up to three times larger — which on this app's screens
meant three rules:

- A control that holds text takes `min-h-` and padding, never a height. A fixed
  height clips its own label, and `src/design/fixedHeight.test.ts` fails the
  build on a tall box that has no width of its own.
- Nothing shrinks the figure to save the layout. `adjustsFontSizeToFit` is for
  text size L, where a long number beside its change chip really has nowhere
  else to go; scaled up it takes its floor and draws the number smaller than
  the label above it.
- Anything laid out in columns asks `useLayout`. `statColumns` divides the
  width by 150 points times the reader's multiplier, which drops a phone to one
  figure per row at the accessibility sizes, and `isTextScaled` is what stacks
  a metric's chip under its figure and a segmented control's segments under
  each other.

---

## Motion

There is no motion token file, and that is the current state rather than an
oversight: a vocabulary written before anything uses it is a set of numbers
nobody has seen on a screen. What the app animates, it animates in three
places, and each one says its own duration.

- List rows enter with a plain 180ms opacity fade (`FadeIn.duration(180)`).
  They deliberately do not slide or stagger: a row that animates in as it is
  recycled during a scroll turns the list into weather.
- `ActionSheet` fades its scrim over the same 180ms.
- `OfflineBanner` fades in and out over 200ms.

Reanimated defaults every animation to `ReduceMotion.System`, so the reader's
Reduce Motion setting is honoured without this app doing anything about it.

Sheets and the tab bar move under the platform's own physics, not ours.
Add a token file when a spring is being argued about, not before.

---

## Haptics

`src/lib/haptics.ts`. The vocabulary is four calls and is meant to stay four —
an app that reaches for a heavier impact to mean "this mattered more" ends up
buzzing constantly and gets switched off in system settings.

- `selection()` — moving between options: a chip, a tab, a picker row.
- `impact()` — committing something.
- `success()` / `error()` — how a request landed.

Every call is fire-and-forget and silently does nothing on hardware without it.

---

## Components

`src/components/ui/`.

- **`ScreenHeader`** — the top of every screen. Native stack headers are off
  throughout (`headerShown: false` in each `_layout.tsx`); leaving them on was
  what put two titles on every root screen, and a stack header cannot sit over
  a full-bleed map. A screen with a back arrow gets the compact title, a tab's
  root screen gets the large one — a rule rather than a prop, so the two cannot
  drift. `floating` lays it over content with its own top inset.
- **`HeaderButton`** — a 44pt round icon button, the size a finger needs: the
  card with a hairline and the glyph in ink, with the floating shadow when it
  sits over the map.
- **`ActionSheet`** — choosing one of a few things, as one grouped list with
  hairline separators and an accent checkmark on the current choice. A real sheet, so the throw-
  down gesture people reach for before they look for Cancel actually works.
  Driven by `isOpen`, not by a ref the caller has to hold.
- **`FilterChips`** — one row of mutually exclusive filters, shared by trips and
  alerts, which previously had three spellings of the same control.
- **`Skeleton` / `CardSkeleton` / `ListPlaceholder`** — a block the shape of the
  row that is coming. Nothing in this app shows a bare centred spinner: it says
  that something is happening and nothing about what, and the layout jumps when
  the data lands.
- **`Button`** — a pill, `min-h-[44px]`. `primary` is ink, `accent` the blue
  (rare), `outline` the card with a control outline, `secondary` a muted fill,
  `ghost` nothing until pressed, `danger` the signal red. `icon` draws an
  Ionicons glyph in the label's colour, so a caller does not pick it.
- **`Card` / `PressableCard`** — white or `surface-850`, a hairline, `rounded-card`
  (12). `elevated` is for something floating over content, `outlined` for a
  card inside a card.
- **`Segmented`** — a hairline track holding pills; the selected one is the
  muted fill with ink text. Stacks into a column when text is scaled.
- **`FilterChips`** — outline pills at rest, ink when selected, with the status
  dot kept in its colour and the count in tabular figures.
- **`Badge` / `SeverityBadge`** — a square-cornered tinted chip. A pill reads as
  a tag you could tap, and on these screens pills are exactly that; a status is
  not.
- **`GlyphTile`, `StatTile`** — an icon on a muted or tinted well, and a figure
  in one.
- **`ErrorScreen`, `OfflineBanner`** — the empty and failed states. The banner
  is an ink bar so it reads as the system talking rather than as content.

Sheets are `@gorhom/bottom-sheet`. It is a dependency rather than something hand
-rolled because the hard part is not the drag: it is deciding, mid-gesture,
whether an upward pan scrolls the list inside the sheet or lifts the sheet
itself. Getting that wrong is the difference between a sheet and a toy.

---

## The tab bar

Four destinations — Live, Timeline, Reports, Settings — drawn by the platform.
`app/(app)/_layout.tsx` uses `NativeTabs` from `expo-router/unstable-native-tabs`,
which is a real `UITabBarController` on iOS and a Material navigation bar on
Android, not a bar drawn in JavaScript.

That is worth more than it sounds. It brings the system's material and its
behaviour on iOS 26: the bar minimises as the fleet list is scrolled and comes
back on the way up, it uses SF Symbols that shift to their filled variant on
selection, and it sits over the map with the same glass every other application
on the phone uses. The hand-drawn version this replaces approximated the look
with a blur view and got the behaviour wrong, because the behaviour is not
something a stylesheet can hold.

Each tab names two icons: an SF Symbol for iOS and the Material equivalent for
Android, chosen for what it means rather than for looking alike. Only iOS gets a
second, filled glyph for selection — a Material bar shows selection with a
tinted pill behind the icon, and swapping the glyph as well would say it twice.

The unread alert count rides on the Live tab, which is where alerts live.

Anything that scrolls must clear the bar, and on iOS it floats over the screen's
whole height — so what ends up under it is not only hidden but untappable, the
native bar takes the touch. `useTabBarClearance()` in `src/design/layout.ts` is
the one answer to that; `usePageContent()` applies it, and no screen writes a
bottom padding of its own.

## The map

OpenFreeMap's **positron** in light and **dark** in dark, tuned the way the web
app tunes them: the repaint is `@routly/shared`, applied per layer here and on
`style.load` there, so the two maps cannot drift a shade apart. Water, land,
parks, roads and labels are repainted into FleetSight's greys so the basemap sits
behind the fleet instead of beside it. The markers carry status in green,
amber, red and grey, and a colourful basemap competes with exactly those hues.
MapTiler's streets style is used untuned instead when
`EXPO_PUBLIC_MAPTILER_KEY` is set. Neither OpenFreeMap style needs a key.

`useBasemapStyle` fetches the style JSON once per theme per process, patches
each layer's paint through `tuneStyle` in `basemap.ts`, and hands MapLibre the
object. While the fetch is in flight the map's container is painted the
basemap's ground colour, so a theme switch does not flash white; if the fetch
fails the plain style URL is used, untuned but working. The download goes
through the shared external fetcher in `lib/api.ts` — the API client would
prefix the backend's URL and attach the session, neither of which belongs on a
tile server.

What is drawn on top lives in `FleetLayers`, in this order: geofences (a
20% fill and a 2px outline in the zone's own colour, tappable), the selected
trip's track (a casing under a green line, the web's route colours from the
same shared module), the vehicles (a status-coloured disc with a card-coloured
ring, plus a soft halo under the selected one), and the heading arrows. The
layers are split by platform — `FleetLayers.native.tsx` on device,
`FleetLayers.tsx` on web — so the native-only bindings never reach the web
bundle, the same split `FleetMap` uses.

A vehicle that is moving carries a heading arrow, rotated to its course and
aligned to the map so it keeps meaning a north-relative bearing. Only the
moving ones: a parked vehicle still reports whatever course it last had, and an
arrow on it says it is going somewhere. Arrows are drawn even where they
collide, because two vehicles metres apart are a real thing.

The map frames the fleet the first time positions arrive, and a "Fit all" pill
brings it back after the reader has wandered. Every camera move goes through
`fitBounds` (see `useMapCamera.ts`). `FleetMap.native.tsx` is the native build
and imports MapLibre directly; `FleetMap.tsx` is what Metro picks for the web,
which has no native module and draws `WebMapFallback`, a list of positions.

## Charts

`src/components/charts/`, drawn on `react-native-svg` rather than taken from a
charting library. Three shapes cover everything this app plots, and a library
would have arrived with its own palette, its own type and its own idea of a
legend, all of which would then have to be argued back into line with the rest
of this document.

- **`BarSeries`** — a series over time, one bar per day, with the busiest one
  picked out. No axis and no grid: at this size they cost more room than they
  return, and the figures that qualify a trend — the peak and which day it was
  — are printed beside it as text where they can be read. `days.ts` beside it
  turns a sparse API series into one bar per day, so a day with no data is a
  gap rather than a missing column.
- **`ScoreRing`** — a score out of a hundred, coloured by the severity band the
  API grades it into. The number sits inside the ring so the whole thing is one
  glance.
- **`ComponentBars`** — what pulled a score down, sorted worst first. The
  weakest component is the only actionable part of a score, so it goes at the
  top rather than being something to scan for.

## Layout rules

- Minimum touch target 44pt, and it is the area that answers a finger rather
  than the area that is drawn. A chip or a segment keeps the 36 points it looks
  right at — Apple's own segmented control is 32 — and takes `COMPACT_HIT_SLOP`
  to reach 44. Rows are `min-h-[56px]`.
- Screen padding 16. Card padding 16. Gap between cards 12.
- Corner radii, from `tailwind.config.js`: `rounded-chip` 8 for chips and icon
  wells, `rounded-card` 12 for cards and grouped lists, `rounded-float` 16 for
  floating panels, `rounded-sheet` 20 for sheets, and `rounded-full` for every
  button, segment and filter.
- A screen owns one `SafeArea` with `edges={['top']}`; nothing nests two.

---

## Icons

One file draws all of them: `scripts/build-icons.mjs`, from the geometry of the
mark Routly is published under on theassettrack.com. Run
`pnpm --filter @routly/mobile build:icons` after editing it; the outputs are
generated and committed, because Expo reads them at build time.

It writes seven, and which background each one may assume is Expo's decision
rather than this project's — `withIosIcons` flattens the light and tinted
variants onto white and keeps transparency only on the dark one:

| File | For |
|------|-----|
| `icon.png` | The icon. Opaque, square to the edge — iOS masks its own corners and rejects an alpha channel |
| `icon-dark.png` | iOS dark appearance. No plate; the system draws the material behind it |
| `icon-tinted.png` | iOS tinted appearance. Greyscale on black, because iOS reads it as luminance and a transparent one would come back a solid block of tint |
| `adaptive-icon.png` | The Android foreground, at 0.88 so the ring clears every launcher mask |
| `adaptive-monochrome.png` | Android 13+ themed icons, drawn from alpha alone |
| `favicon.png` | The web build. Keeps the published logo's own corners |
| `splash.png` | The launch mark. Transparent — `app.json` paints the background |

---

## Offline

The query cache is written to disk (`lib/queryPersister.ts`), so a phone that
opens the app in a dead spot sees the fleet as it was rather than a set of
empty screens. A day is the ceiling: older than that and the positions are not
worth showing even with a label on them.

The label is the point. A map of positions is a claim about where things are
*now*, and twenty-minute-old positions presented as live are worse than nothing
— so `OfflineBanner` sits over every screen, including sign-in, where a refused
password and a dead connection otherwise look identical.

## Still to do

- The fleet list shows raw coordinates where an address belongs. The backend
  geocodes — trips already show addresses — the fleet list does not ask.
- Push notifications do not exist. There is no notification library in the
  dependencies, no device-token registration, and no sender on the backend. An
  alert only arrives if the app is open and the reader waits out the poll.
- The floating map controls are hairline circles with a shadow. iOS 26 draws
  chrome over content in Liquid Glass, which would need `expo-glass-effect` and
  a fallback for Android and older iOS.
