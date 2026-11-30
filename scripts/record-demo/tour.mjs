/**
 * The lap the README demo shows, and the capture of it.
 *
 * Live map, a vehicle picked from the list so the map flies down to it, the
 * trip logbook, fuel analytics with a chart tooltip, the KPI dashboard, and
 * home through the overview to the live map again. It starts and ends on the
 * same screen with the pointer in the same place, which is what lets the
 * encoder fold the end into the beginning and loop without a cut.
 *
 * Captured with Chrome's screencast rather than Playwright's `recordVideo`:
 * that one is VP8 at a fixed low bitrate, and its codec noise was most of the
 * old GIF's size. The screencast hands over a frame each time the page paints,
 * stamped with when it painted.
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createPointer, stagePage } from './pointer.mjs';

/**
 * A laptop's viewport, drawn at twice its pixels. Below 1280 the app collapses
 * its vehicle list under the map; above it the type gets too small to read
 * once the frame is scaled to the README's width.
 */
const VIEWPORT = { width: 1280, height: 800 };

/**
 * Headless Chromium draws WebGL in software unless asked otherwise, and at
 * twice a laptop's pixels SwiftShader could not keep up with MapLibre and the
 * screencast at once: a twenty-second lap took forty-seven, with the map black
 * for six of them. The full browser in its new headless mode takes the GPU.
 * Metal is the macOS backend; on another machine drop the flag.
 */
const LAUNCH = {
  channel: 'chromium',
  args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'],
};

/** A cold MapLibre paints an empty frame before its first tiles. */
const MAP_TILE_MS = 4500;

const CHART = '.recharts-surface';
const TRIP_ROW = 'a[href^="/dashboard/trips/"]';

const nav = (page, label) => page.getByRole('link', { name: label, exact: true }).first();
const liveMapTab = (page) => page.getByText('Live map', { exact: true }).first();

/**
 * The chart worth running the pointer across: the biggest on screen that draws
 * a line or an area. A bar chart's hover band is a pale slab in the dark theme,
 * where a line chart's is a hairline.
 */
async function chartToSweep(page) {
  await page.waitForSelector(CHART, { timeout: 30_000 });
  return page.$$eval(CHART, (nodes) => {
    const boxes = nodes
      .map((node) => ({
        box: node.getBoundingClientRect().toJSON(),
        traced: Boolean(node.querySelector('.recharts-line, .recharts-area')),
      }))
      .filter(({ box }) => box.top + box.height / 2 < window.innerHeight - 40)
      .sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height);
    return (boxes.find(({ traced }) => traced) ?? boxes[0]).box;
  });
}

/** Across the middle of a chart, slowly enough for its tooltip to keep up. */
async function sweep(pointer, box, ms) {
  const y = box.y + box.height * 0.55;
  await pointer.glide({ x: box.x + box.width * 0.22, y });
  await pointer.glide({ x: box.x + box.width * 0.78, y }, ms);
}

async function lap(page, pointer) {
  const wait = (ms) => page.waitForTimeout(ms);

  await wait(900);
  // Aimed at the row's middle, between name and speed, so the pointer does
  // not sit on the name it just picked.
  await pointer.click(await pointer.aim(page.getByRole('button', { name: /DAF LF 290/ }).first()));
  await wait(2600);

  await pointer.click(await pointer.aim(nav(page, 'Trips'), 56));
  await page.waitForSelector(TRIP_ROW, { timeout: 30_000 });
  await wait(600);
  const rows = page.locator(TRIP_ROW);
  await pointer.glide(await pointer.aim(rows.nth(1), 140));
  await pointer.glide(await pointer.aim(rows.nth(4), 160), 1100);
  await wait(500);

  await pointer.click(await pointer.aim(nav(page, 'Fuel'), 56));
  await wait(1400);
  await sweep(pointer, await chartToSweep(page), 1600);
  await wait(600);

  await pointer.click(await pointer.aim(nav(page, 'Dashboard'), 56));
  await wait(1400);
  await sweep(pointer, await chartToSweep(page), 1400);
  await wait(600);

  // Home the long way: the sidebar opens the overview, the tab opens the map.
  await pointer.click(await pointer.aim(nav(page, 'Map'), 56));
  await wait(1900);
  if (!page.url().includes('view=map')) await pointer.click(await pointer.aim(liveMapTab(page)));
  await wait(2400);
}

async function openStart(page, pointer, origin) {
  await page.goto(`${origin}/dashboard?view=map`, { waitUntil: 'load' });
  await page.waitForSelector('canvas.maplibregl-canvas', { timeout: 30_000 });
  await page.waitForTimeout(MAP_TILE_MS);
  await pointer.place(await pointer.aim(liveMapTab(page)));
  await page.waitForTimeout(600);
}

/** Records one lap into `work` as JPEG frames; returns them with their paint times. */
export async function recordTour(origin, work) {
  const browser = await chromium.launch(LAUNCH);
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
  await context.addInitScript(stagePage);
  const page = await context.newPage();
  const pointer = createPointer(page);

  // One unrecorded lap first: it registers the mock worker and seeds the fleet,
  // and caches every tile and chunk the recorded lap needs.
  console.log('> warm-up lap');
  await openStart(page, pointer, origin);
  await lap(page, pointer);

  console.log('> recording');
  await openStart(page, pointer, origin);
  const cdp = await context.newCDPSession(page);
  const frames = [];
  const writes = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const file = join(work, `f${String(frames.length).padStart(5, '0')}.jpg`);
    frames.push({ file, at: metadata.timestamp });
    writes.push(writeFile(file, Buffer.from(data, 'base64')));
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 });
  await lap(page, pointer);
  const end = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  await Promise.all(writes);
  await browser.close();

  console.log(`> ${frames.length} frames over ${(end - frames[0].at).toFixed(1)} s`);
  return { frames, end };
}
