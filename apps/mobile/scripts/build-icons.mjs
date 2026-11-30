#!/usr/bin/env node
/**
 * Draws every icon this app ships — the launcher icon and its dark and tinted
 * appearances, the Android adaptive foreground and its themed monochrome
 * layer, the web favicon and the splash mark — from one description of the
 * Routly mark.
 *
 * The mark is not invented here. It is the logo Routly is already published
 * under on theassettrack.com (`/products/routly/logo.svg`): a dashed ring for
 * the track, the route drawn across it, a filled dot where the route ends and a
 * white one where it began. The geometry below is that file's, in its own
 * 40-unit box, so the two cannot drift apart by eye — if the product mark
 * changes, change these numbers and re-run.
 *
 * What it replaces was a blue letter R on navy, which said nothing about the
 * product and matched neither the web app nor the product page.
 *
 * Every output is generated, and all four are committed: Expo reads PNGs at
 * build time and nothing in a build pipeline is going to run this. Run it with
 * `pnpm --filter @routly/mobile build:icons` after editing the mark. Needs
 * `rsvg-convert` (brew install librsvg) and ImageMagick.
 */
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

const OUT = new URL('../assets/images/', import.meta.url).pathname;

/** The mark's own palette, from the published logo. */
const INK = '#0a0a0b';
const LIME = '#caff00';
const RING = '#2a2a2e';
const CHALK = '#fafafa';

/**
 * The same mark in the three appearances iOS 18 introduced and iOS 26 leans
 * on, plus Android's themed layer. Only the ink lightens or goes away — the
 * geometry below never changes, because an icon that redraws itself per
 * appearance stops being one icon.
 *
 * What each one may assume about its background is decided by Expo, not here
 * (`withIosIcons`): the light and tinted variants are flattened onto white
 * before they reach the asset catalogue, and only the dark one keeps its
 * transparency. So `dark` carries no plate and sits on whatever dark material
 * the system draws, while `tinted` has to bring its own black plate — handed a
 * transparent one it would come back a solid block of tint. Apple reads the
 * tinted variant as luminance, so it is greyscale with the hierarchy intact:
 * the track and the route bright, the inner ring dim.
 */
const APPEARANCES = {
  light: { lime: LIME, ring: RING, chalk: CHALK },
  dark: { lime: LIME, ring: 'rgba(250,250,250,0.22)', chalk: CHALK },
  tinted: { lime: '#fafafa', ring: '#5a5a5a', chalk: '#a8a8a8' },
  /** Android draws the themed layer from this one's alpha, so only shape counts. */
  monochrome: { lime: '#ffffff', ring: '#ffffff', chalk: '#ffffff' },
};

/**
 * The mark, in the 40-unit box the published logo uses.
 *
 * `scale` shrinks it about the centre. The mark spans 30 of the 40 units, so at
 * 1 it fills three quarters of its tile — right for an iOS icon, too wide for
 * an Android adaptive foreground, whose outer sixth any launcher may crop.
 */
function mark(scale = 1, appearance = 'light') {
  const { lime, ring, chalk } = APPEARANCES[appearance];
  return `<g transform="translate(20 20) scale(${scale}) translate(-20 -20)">
    <circle cx="20" cy="20" r="14" fill="none" stroke="${lime}" stroke-width="2" stroke-dasharray="6 3"/>
    <circle cx="20" cy="20" r="9" fill="none" stroke="${ring}" stroke-width="1.5"/>
    <path d="M13 23 16 18 24 21 27 16" fill="none" stroke="${lime}" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="27" cy="16" r="2.5" fill="${lime}"/>
    <circle cx="13" cy="23" r="1.5" fill="${chalk}"/>
  </g>`;
}

/** A square tile of the mark. `radius` and `background` are in the 40-unit box. */
function tile({ background, radius = 0, scale = 1, appearance = 'light' }) {
  const plate = background
    ? `<rect width="40" height="40" rx="${radius}" fill="${background}"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${plate}${mark(scale, appearance)}</svg>`;
}

const TARGETS = [
  {
    file: 'icon.png',
    width: 1024,
    // iOS rejects an icon with an alpha channel and masks the corners itself,
    // so this one is opaque and square to the edge.
    flatten: true,
    svg: tile({ background: INK }),
  },
  {
    // iOS composites this over its own dark material, so it brings no plate.
    file: 'icon-dark.png',
    width: 1024,
    svg: tile({ appearance: 'dark' }),
  },
  {
    // Black rather than the brand ink: iOS reads this one as luminance, and
    // #0a0a0b would come back a hair brighter than the tint's own floor.
    file: 'icon-tinted.png',
    width: 1024,
    flatten: true,
    background: '#000000',
    svg: tile({ background: '#000000', appearance: 'tinted' }),
  },
  {
    file: 'adaptive-icon.png',
    width: 1024,
    // Android composites this over `android.adaptiveIcon.backgroundColor` and
    // may crop it to a circle, a squircle or a rounded square. 0.88 pulls the
    // ring inside the safe zone every one of those shapes keeps.
    svg: tile({ scale: 0.88 }),
  },
  {
    // The themed layer, drawn from alpha alone, inside the same safe zone as
    // the foreground it stands in for.
    file: 'adaptive-monochrome.png',
    width: 1024,
    svg: tile({ scale: 0.88, appearance: 'monochrome' }),
  },
  {
    // Not masked by anything, so it keeps the published logo's own corners.
    file: 'favicon.png',
    width: 64,
    flatten: true,
    svg: tile({ background: INK, radius: 8 }),
  },
  {
    // A square tile, not a screen-sized canvas. `expo-splash-screen` centres
    // this image at `imageWidth` points and fits it there, so a 1284×2778 one
    // was fitted by its height into a 100-point box and arrived on the launch
    // screen as a twenty-point speck. Transparent, because `app.json` paints
    // the background: one colour in one place, correct on both appearances.
    file: 'splash-icon.png',
    width: 1024,
    svg: tile({}),
  },
];

const work = await mkdtemp(join(tmpdir(), 'routly-icons-'));
try {
  for (const target of TARGETS) {
    const source = join(work, `${target.file}.svg`);
    await writeFile(source, target.svg);

    const out = join(OUT, target.file);
    const size = target.width
      ? ['--width', String(target.width), '--height', String(target.width)]
      : [];
    await run('rsvg-convert', [...size, '--output', out, source]);

    if (target.flatten) {
      const background = target.background ?? INK;
      // `-strip` for the timestamp: without it ImageMagick stamps the hour into
      // every flattened file, so re-running this reported four icons changed
      // when none of their pixels had.
      await run('magick', [
        out,
        '-background',
        background,
        '-alpha',
        'remove',
        '-alpha',
        'off',
        '-strip',
        out,
      ]);
    }
    const { stdout } = await run('magick', ['identify', '-format', '%wx%h %A', out]);
    console.log(`  ${target.file.padEnd(18)} ${stdout}`);
  }
} finally {
  await rm(work, { recursive: true, force: true });
}
