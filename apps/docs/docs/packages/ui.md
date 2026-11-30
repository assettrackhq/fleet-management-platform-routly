---
title: "Package: @routly/ui"
description: "The shared React component kit."
sidebar_position: 3
---

# Package: @routly/ui

## Purpose

The components every Routly web surface is built from, so a button is the same button in the web app and the admin console. Everything here is presentational and knows nothing about routing, data fetching or translation; translated or provider-bound pieces stay with the app.

## Components

All exports come from `src/index.ts`, one file per component:

| Export | Role |
|---|---|
| `Button`, `buttonVariants` | Actions, with `Badge` and `badgeVariants` for status chips |
| `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `CardAction` | Content containers |
| `Input`, `Label`, `Checkbox`, `Switch`, `Select`, `SearchField`, `DatePicker`, `DateRangePicker`, `Calendar` | Form controls and pickers |
| `Table` family, `Pagination`, `Tabs`, `SegmentedControl`, `segmentedTrack`, `navRow` helpers | Data display and navigation |
| `PageShell`, `PageBody`, `PageHeader`, `ModalShell`, `Popover`, `Separator`, `Skeleton`, `Spinner`, `EmptyState`, `ErrorState`, `LoadingState` | Page frame and states |
| `cn` | Conditional class merging |

## Usage

The package is consumed as source (`main` points at `./src/index.ts`), with three stylesheets: `theme.css`, `base.css` and `calendar.css`. The web app imports all three in `apps/frontend/src/globals.css` and tells Tailwind to scan the package:

```css
@import '@routly/ui/theme.css';
@import '@routly/ui/base.css';
@source '../../packages/ui/src/**/*.{ts,tsx}';
```

## Rules

Keep it free of app imports: no router, no query client, no i18n. Radix (`popover`, `select`, `slot`, `switch`) plus `class-variance-authority`, `clsx`, `tailwind-merge`, `date-fns`, `lucide-react` and `react-day-picker` cover the primitives; React 19 is a peer dependency.

## Source files

- `packages/ui/package.json`
- `packages/ui/src/index.ts`
- `packages/ui/theme.css`
- `packages/ui/base.css`
- `packages/ui/calendar.css`

## Related

- [Design system](../development/design-system.md)
