// ABOUTME: Guards the first-paint download: gzips the static import closure of the built entry chunk.
// ABOUTME: Run after `pnpm --filter @routly/frontend build` (production, not demo); exits 1 over budget.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

/**
 * Budget for the initial closure, KiB gzip. Lower it when a cut lands; never
 * raise it without saying why in the PR that does.
 *
 * 2026-10-21: 417 KiB before the locale split, 342 after, 257 once barrel
 * members and zod stopped riding along (#440); the budget is the measured
 * number plus 5%. See apps/docs development/performance.
 */
const BUDGET_KIB = Number(process.env.BUNDLE_BUDGET_KIB ?? 0) || 270;

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const entry = html.match(/<script[^>]+type="module"[^>]+src="\/(assets\/[^"]+\.js)"/)?.[1];
if (!entry) {
  console.error(
    'bundle-budget: no module entry in dist/index.html; run `pnpm --filter @routly/frontend build` first'
  );
  process.exit(2);
}
if (
  fs.existsSync(path.join(dist, 'mockServiceWorker.js')) &&
  /msw|mocks/i.test(fs.readdirSync(path.join(dist, 'assets')).join(' '))
) {
  console.warn(
    'bundle-budget: dist looks like a demo build (mocks in assets); budget is for the production build'
  );
}

// Static imports only (`import ... from "./x.js"`, `import "./x.js"`): a dynamic
// `import()` is a later download and does not count.
const STATIC = /(?:^|[;\s}])import\s*(?:[^'"()]*?from\s*)?["']\.\/([^"']+\.js)["']/g;

const seen = new Set();
const queue = [entry];
while (queue.length) {
  const file = queue.pop();
  if (seen.has(file)) continue;
  seen.add(file);
  const source = fs.readFileSync(path.join(dist, file), 'utf8');
  const base = path.dirname(file);
  for (const match of source.matchAll(STATIC)) queue.push(path.join(base, match[1]));
}

let raw = 0;
let gzip = 0;
const rows = [];
for (const file of seen) {
  const bytes = fs.readFileSync(path.join(dist, file));
  const gz = zlib.gzipSync(bytes).length;
  raw += bytes.length;
  gzip += gz;
  rows.push([gz, file]);
}
rows.sort((a, b) => b[0] - a[0]);
for (const [gz, file] of rows.slice(0, 10)) {
  console.log(`${(gz / 1024).toFixed(1).padStart(7)} KiB  ${file}`);
}
const kib = gzip / 1024;
console.log(
  `initial static closure: ${seen.size} files, ${(raw / 1024).toFixed(0)} KiB raw, ${kib.toFixed(0)} KiB gzip (budget ${BUDGET_KIB})`
);
const emitted = fs
  .readdirSync(path.join(dist, 'assets'))
  .filter((file) => file.endsWith('.js')).length;
console.log(`emitted JS files: ${emitted}`);
if (kib > BUDGET_KIB) {
  console.error(`bundle-budget: over budget by ${(kib - BUDGET_KIB).toFixed(0)} KiB`);
  process.exit(1);
}
