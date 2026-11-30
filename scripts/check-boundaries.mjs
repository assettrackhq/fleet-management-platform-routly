/**
 * Import boundary checks.
 *
 * Layering the package manager cannot see: the UI kit stays auth-free, apps
 * never reach into each other, nobody imports built `dist` output by path,
 * and the old unscoped SDK name stays gone. Runs in CI after lint; run it
 * locally with `pnpm boundaries`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function files(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist') continue;
    const full = path.join(dir, entry);
    let stat;
    try {
      stat = statSync(full);
    } catch {
      continue;
    }
    if (stat.isDirectory()) files(full, out);
    else if (/\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(entry)) out.push(full);
  }
  return out;
}

const SOURCES = [
  'apps/backend/src',
  'apps/frontend/src',
  'apps/admin/src',
  'apps/mobile/src',
  'apps/mobile/app',
  'packages/ui/src',
  'packages/shared/src',
  'packages/mocks/src',
  'packages/sdk/src',
  'packages/auth/src',
  'packages/fleet-telematics-store/src',
  'packages/fleet-telematics-analytics/src',
].flatMap((dir) => {
  try {
    return files(path.join(REPO, dir));
  } catch {
    return [];
  }
});

/**
 * Every module a file names: static imports and re-exports, side-effect
 * imports, `import()` and `require()`. Matching only lines with `from` missed
 * the last three, so a dynamic import walked through every rule.
 */
const SPECIFIER =
  /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s+)['"]([^'"\n]+)['"]/gm;

const APPS = ['backend', 'frontend', 'admin', 'mobile'];
// Forward slashes: path.relative returns backslashes on Windows, and every
// prefix below is written with slashes. Without this the check sees no files
// for any app on a Windows checkout and fails loudly (which is still better
// than passing in silence, but not what you want locally).
const slashes = (p) => p.split(path.sep).join('/');
const appOf = (rel) =>
  APPS.find((app) => {
    const r = slashes(rel);
    return r === `apps/${app}` || r.startsWith(`apps/${app}/`);
  });

// When the apps moved under apps/, appOf kept matching the old roots, found no
// app for any file, and the cross-app rules passed everything in silence. A
// rule that sees nothing should say so rather than report "ok".
for (const app of APPS) {
  if (!SOURCES.some((file) => appOf(path.relative(REPO, file)) === app)) {
    console.error(`Boundary check sees no files for '${app}': has the app moved?`);
    process.exit(1);
  }
}

/**
 * Frontend layering: `components`, `lib` and `hooks` are shared and never
 * import a route, and one `app/dashboard/<feature>` never imports another's
 * files. Shared pieces a second feature needs move to `components/` or `lib/`.
 */
const FRONTEND = 'apps/frontend/src/';
// Pages that exist to embed other features' views: a vehicle's tabs and a
// geofence's journal. Everything else shares through `components/` or `lib/`.
const COMPOSES = /^app\/dashboard\/(vehicles\/\[id\]\/tabs|geofences\/\[id\])\//;
function frontendRules(rel, file, specifier, at) {
  const resolved = specifier.startsWith('@/')
    ? FRONTEND + specifier.slice(2)
    : specifier.startsWith('.')
      ? slashes(path.relative(REPO, path.resolve(path.dirname(file), specifier)))
      : null;
  if (!resolved) return;
  const here = rel.slice(FRONTEND.length);
  if (/^(components|lib|hooks)\//.test(here) && resolved.startsWith(`${FRONTEND}app/`)) {
    at('shared frontend code never imports app/');
  }
  // `dashboard/components` and `dashboard/hooks` are the dashboard's own
  // shared layers, not features.
  const feature = (p) => {
    const name = p.match(/^app\/dashboard\/([^/]+)\//)?.[1];
    return name === 'components' || name === 'hooks' ? undefined : name;
  };
  const mine = feature(here);
  const theirs = feature(resolved.slice(FRONTEND.length));
  if (mine && theirs && mine !== theirs && !COMPOSES.test(here)) {
    at('dashboard features never import each other');
  }
  if (/^app\/dashboard\/(components|hooks)\//.test(here) && theirs) {
    at('dashboard shared code never imports a feature');
  }
}

/**
 * Backend layering: `routes/` is HTTP glue over `services/`, which sit over
 * `lib/`. Dependencies point down only, so a route change cannot break a
 * worker: `services/` and `lib/` never import `routes/`, and `lib/` never
 * imports `services/` or `plugins/`.
 */
const BACKEND = 'apps/backend/src/';
function backendRules(rel, file, specifier, at) {
  if (!specifier.startsWith('.')) return;
  const here = rel.slice(BACKEND.length).split('/')[0];
  const target = slashes(path.relative(REPO, path.resolve(path.dirname(file), specifier)));
  if (!target.startsWith(BACKEND)) return;
  const there = target.slice(BACKEND.length).split('/')[0];
  if ((here === 'services' || here === 'lib') && there === 'routes') {
    at('services and lib never import routes');
  }
  if (here === 'lib' && (there === 'services' || there === 'plugins')) {
    at('lib never imports services or plugins');
  }
}

const violations = [];
const report = (rule, file, source, index, specifier) => {
  const line = source.slice(0, index).split('\n').length;
  violations.push(`[${rule}] ${path.relative(REPO, file)}:${line}: '${specifier}'`);
};

for (const file of SOURCES) {
  const rel = slashes(path.relative(REPO, file));
  const inUi = rel.startsWith('packages/ui/src');
  const inShared = rel.startsWith('packages/shared/src');
  const inMobile = appOf(rel) === 'mobile';
  const source = readFileSync(file, 'utf8');

  for (const match of source.matchAll(SPECIFIER)) {
    const specifier = match[1];
    const at = (rule) => report(rule, file, source, match.index, specifier);

    if (inUi && /^(better-auth|@better-auth\/|@routly\/auth)(\/|$)/.test(specifier)) {
      at('ui stays auth-free');
    }
    if (specifier.includes('/dist/') && !specifier.startsWith('maplibre-gl/dist/')) {
      at('no dist deep imports');
    }
    if (/^routly-sdk(\/|$)/.test(specifier)) at('no unscoped SDK name');

    // An app reaching into another app's files, by relative path or by name.
    const from = appOf(rel);
    if (from && specifier.startsWith('.')) {
      const target = appOf(path.relative(REPO, path.resolve(path.dirname(file), specifier)));
      if (target && target !== from) at('apps never reach into each other');
    }
    if (from && /^@routly\/(backend|frontend|admin|mobile)(\/|$)/.test(specifier)) {
      at('apps never reach into each other');
    }

    if (rel.startsWith('apps/frontend/src/')) frontendRules(rel, file, specifier, at);
    if (rel.startsWith(BACKEND)) backendRules(rel, file, specifier, at);

    if (
      inShared &&
      /^@routly\/(frontend|admin|mobile|backend|mocks|sdk|ui|auth)(\/|$)/.test(specifier)
    ) {
      at('shared stays dependency-free of apps');
    }
    // Mobile wires better-auth to Expo itself; it just must not take the
    // web factory, which reads window.location.
    if (inMobile && /^@routly\/auth(\/|$)/.test(specifier)) at('mobile keeps its own auth');
  }
}

if (violations.length > 0) {
  console.error(`Boundary violations: ${violations.length}\n${violations.join('\n')}`);
  process.exit(1);
}
console.log(`Boundaries ok (${SOURCES.length} files).`);
