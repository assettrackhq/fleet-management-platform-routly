---
title: "Design system"
description: "Tokens, the shared UI package, semantic colours and the lint rules that enforce them."
sidebar_position: 4
---

# Design system

Every web surface renders from one palette. The tokens carry a value per theme, so components reference meaning (`bg-background`, `text-success`) and never a fixed colour. Themes switch by redefining tokens, and any raw colour survives the swap and breaks in the other theme.

## Principles

Use semantic tokens only: `bg-background`, `text-foreground`, `text-muted-foreground`, `bg-primary`, `border-border`. Never `bg-white`, `text-black`, or a Tailwind palette shade such as `text-red-500`: every 500 shade measured failed AA on the light card. Compose conditional classes with `cn()`. The full rules are in the [contributor guide](./contributing.md).

## Status and category colours

Severity uses `text-success`, `text-error`, `text-warning` and `text-info`, or the fleet utilities `text-status-moving` and friends. Kind, as opposed to severity (event type, trip type, expense category), uses the eleven categorical hues `text-event-blue` through `text-event-sky`. Both sets carry per-mode values, so neither needs a `dark:` variant. A chip washes its colour behind the text at 12 percent, for example `bg-success/12 text-success`.

## Stored colours

A colour that came out of the database is not a token and cannot be trusted: an operator can pick a hue that is unreadable as text on a card. Draw it through `storedColorChip` or `storedColorMark` in `apps/frontend/src/lib/storedColor.ts`. The functions keep the operator hue, take lightness and a chroma ceiling from the theme, and return `undefined` for anything that is not a plain hex, leaving the fallback classes in place.

## Tokens pipeline

`@routly/tokens` publishes `tokens.css` (palette), `themes.css` (light and dark definitions), `elevation.css` (shadows) and `tokens.json`, the same palette generated for React Native, which has no CSS custom properties. `node build.mjs` regenerates the JSON; `pnpm --filter @routly/tokens test` runs the generator with `--check` and fails when the JSON is stale. Rebuild the JSON in the same PR as any token edit.

## Components

Shared components live in `packages/ui/src/` (`Button`, `Card`, `Table`, `Tabs`, `Select`, `DatePicker`, `PageShell` and others) with `theme.css` mapping the tokens into Tailwind and `base.css` holding base styles. To add or change one: keep it auth-free (the boundary check rejects auth imports there), export it through `index.ts`, and cover it with a vitest suite. The package is consumed as source, so there is no build step between edit and use.

## Lint enforcement

The three GritQL plugins forbid raw palette shades, arbitrary radius values and `rounded-full` lozenges. They apply to `apps/admin/`, `apps/frontend/` and `packages/`. Fix a warning by reaching for the token or the component that already encodes the decision, not by working around the rule.

## Accessibility

Minimum touch target 44 px. Semantic HTML: `button`, `nav`, `main`. Every icon-only button carries an `aria-label`. Everything is reachable and operable by keyboard. Biome's `a11y` group warns on the common misses.

## Both themes

Verify every visual change in light and dark. The tokens carry both values, so a correct implementation needs no `dark:` variant; a raw colour or a missing token shows up immediately in the other theme.

## Source files

- `packages/tokens/package.json`
- `packages/ui/src/`
- `apps/frontend/src/lib/storedColor.ts`
- `biome.json`

## Related

- [Package: @routly/ui](../packages/ui.md)
- [Package: @routly/tokens](../packages/tokens.md)
- [Code style](./code-style.md)
- [Mobile design rules](../mobile/design.md)
