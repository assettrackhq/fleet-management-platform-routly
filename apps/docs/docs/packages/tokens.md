---
title: "Package: @routly/tokens"
description: "The palette and elevation tokens as CSS and JSON."
sidebar_position: 4
---

# Package: @routly/tokens

## Purpose

One palette for every surface that renders the product: the web app, the admin console, this docs site and the phone. Colours are stated once in OKLCH in `tokens.css`; everything else is derived from that file, so the surfaces cannot drift apart.

## Files

| File | Defines |
|---|---|
| `tokens.css` | Base tokens: surfaces, signal colours, eleven categorical hues, charts, sidebar, radius. `:root` is light, `.dark` is dark. |
| `themes.css` | Brand palettes, one block per `data-theme` value: a hue rotation of the brand alone; the surfaces never move. |
| `elevation.css` | Three shadow levels, written out per mode because a black shadow on a near-black page reads as nothing. |
| `tokens.json` | Generated hex copy of the palette for consumers that cannot read CSS or OKLCH. Do not edit by hand. |
| `build.mjs` | Converts OKLCH to sRGB hex and writes `tokens.json`; `--check` fails instead of writing. |

Signal colours clear AA on `--card` and on their own 12% wash. Grounds are chroma 0: the only saturated things on screen are the accent and the colours that carry information.

## Build and check

Regenerate `tokens.json` after editing `tokens.css` and commit the result:

```bash
node build.mjs
```

The `test` script runs the freshness guard:

```bash
pnpm test
```

That is `node build.mjs --check`: a token edited in CSS without rebuilding fails instead of shipping a stale palette.

## Consumers

| Consumer | Imports |
|---|---|
| `frontend` | `tokens.css`, `themes.css` and `elevation.css` in `apps/frontend/src/globals.css` |
| `admin` | The same three files in `apps/admin/src/globals.css` |
| `apps/docs` | `tokens.css` and `elevation.css` in `src/css/custom.css`; the brand palettes are deliberately not imported |
| `mobile` | `tokens.json`: React Native reads neither CSS custom properties nor OKLCH, so the values are converted once in `build.mjs` |

A frontend test reads `tokens.json` to measure the palette rather than rendering it.

## Source files

- `packages/tokens/package.json`
- `packages/tokens/tokens.css`
- `packages/tokens/themes.css`
- `packages/tokens/elevation.css`
- `packages/tokens/tokens.json`
- `packages/tokens/build.mjs`

## Related

- [Design system](../development/design-system.md)
- [Mobile design rules](../mobile/design.md)
