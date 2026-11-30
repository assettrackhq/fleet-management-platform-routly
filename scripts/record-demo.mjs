#!/usr/bin/env node
/**
 * Records `docs/assets/demo.webp`, the tour at the top of the README.
 *
 * The demo used to be made by hand, so re-recording it after a UI change meant
 * remembering which screens it covered, at what size, for how long — and the
 * README's alt text was the only record of any of it. This script is that
 * record: `record-demo/tour.mjs` is the lap the alt text describes, and the
 * output is reproducible from a clean checkout.
 *
 * It records the DEMO BUILD, not the dev server — the same bundle
 * demo.routly.app serves, answering its own API through the mock worker, so the
 * recording cannot show anything a visitor to the demo will not see. Set
 * `DEMO_ORIGIN=https://demo.routly.app` to record the deployed demo instead of
 * building one, which is the way to go when the worktree carries uncommitted
 * work that should not end up on the tape.
 *
 * Run it with `pnpm record:demo`. Needs ffmpeg and img2webp (Homebrew `webp`)
 * on PATH, and the full Chromium Playwright downloads with
 * `pnpm dlx playwright install chromium`.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encode, run } from './record-demo/encode.mjs';
import { recordTour } from './record-demo/tour.mjs';

/**
 * The README's width, at twenty frames a second: enough for the pointer and the
 * map's flight to read as motion rather than as a slideshow, which is what the
 * GIF this replaced was at twelve, with every held screen collapsed to a frame.
 */
const OUTPUT = { file: 'docs/assets/demo.webp', width: 1000, fps: 20, fade: 0.6, quality: 85 };

const PORT = 4173;
// `localhost`, not `127.0.0.1`: `vite preview` binds the hostname, and on a
// machine that resolves localhost to ::1 first the v4 literal simply refuses.
const LOCAL = `http://localhost:${PORT}`;

async function waitForServer(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Not up yet. Vite preview takes a second or two.
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`${url} did not come up`);
}

async function serveDemoBuild() {
  console.log('> building the demo bundle');
  await run('pnpm', ['--filter', '@routly/frontend^...', 'build']);
  await run('pnpm', ['--filter', '@routly/frontend', 'build:demo']);

  console.log('> serving it');
  const server = spawn(
    'pnpm',
    ['--filter', '@routly/frontend', 'preview:demo', '--port', String(PORT), '--strictPort'],
    { stdio: 'ignore' }
  );
  await waitForServer(LOCAL);
  return server;
}

async function main() {
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: run directly rather than as a turbo task, so turbo has no cache key to declare it in.
  const deployed = process.env.DEMO_ORIGIN;
  const server = deployed ? null : await serveDemoBuild();
  const work = await mkdtemp(join(tmpdir(), 'routly-demo-'));

  try {
    const { frames, end } = await recordTour(deployed ?? LOCAL, work);

    console.log('> encoding');
    const result = await encode({ frames, end, work, ...OUTPUT });
    const { size } = await stat(OUTPUT.file);
    console.log(
      `> done: ${OUTPUT.file} (${(size / 1024 / 1024).toFixed(2)} MB, ` +
        `${result.length.toFixed(1)} s loop, ${result.frames} frames)`
    );
  } finally {
    server?.kill();
    // `KEEP_FRAMES=1` leaves the captured frames and the master behind, which is
    // what you want when tuning the encode: re-encoding is seconds, re-recording
    // the lap is minutes.
    // biome-ignore lint/suspicious/noUndeclaredEnvVars: as above.
    if (process.env.KEEP_FRAMES === '1') {
      console.log(`> kept the frames in ${work}`);
    } else {
      await rm(work, { recursive: true, force: true });
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
