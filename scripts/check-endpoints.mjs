#!/usr/bin/env node
/**
 * Every hand-written API path must exist in the contract.
 *
 * The frontend's and the admin console's SDK calls are type-checked, but the
 * mobile app goes through a hand transport (apps/mobile/src/api) where the
 * endpoint is a string literal: a typo compiles fine and 404s at runtime.
 * The mocks' MSW handlers have the same property in reverse — a handler for
 * a route the API no longer describes serves a phantom.
 *
 * This reads every `/v1/...` literal out of those trees and checks it against
 * `openapi.json`. Path params in any spelling (`:id`, `${id}`) match `{id}`.
 * Runs in CI as part of `pnpm boundaries`; run it locally the same way.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(REPO, '..');

const document = JSON.parse(readFileSync(path.join(ROOT, 'packages/sdk/openapi.json'), 'utf8'));
const PATHS = new Set(Object.keys(document.paths ?? {}));

function files(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry === 'node_modules' || entry === 'dist') continue;
    const full = path.join(dir, entry);
    let stat;
    try {
      stat = statSync(full);
    } catch {
      continue;
    }
    if (stat.isDirectory()) files(full, out);
    // Tests assert on fake routes on purpose (`/v1/things`); docs live prose.
    else if (/\.(ts|tsx|mts|js|jsx|mjs)$/.test(entry) && !/[./](__tests__|test)\b/.test(full))
      out.push(full);
  }
  return out;
}

/** `/v1/...` inside quotes or backticks, with any `${...}`/`:param` normalized. */
const LITERAL = /['"`](\/v1\/[^'"`\s?#]*)['"`]/g;

function normalize(literal) {
  return (
    literal
      // MSW matchers prefix any base URL.
      .replace(/^\*\//, '')
      // `:id` and `${id}` (incl. `${x.id}`) both mean a path param.
      .split('/')
      .map((seg) => (/^(:|\$\{)/.test(seg) ? '{param}' : seg))
      .join('/')
      // Collapse `{param}` names: the contract names them, we only place them.
      .replace(/\{[^/{}]+\}/g, '{param}')
  );
}

const documented = new Set([...PATHS].map((p) => p.replace(/\{[^/{}]+\}/g, '{param}')));

const TREES = [
  'apps/mobile/src',
  'apps/mobile/app',
  'apps/admin/src',
  'packages/mocks/src/handlers',
];
const failures = [];

/** `const USERS_BASE = '/v1/users'` then `` `${USERS_BASE}/me` `` — resolve. */
const PREFIX = /const\s+(\w+)\s*=\s*['"`](\/v1\/[^'"`]+)['"`]/g;

for (const tree of TREES) {
  for (const file of files(path.join(ROOT, tree))) {
    // Line and block comments are prose, not requests.
    const text = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .map((line) => line.split('//')[0])
      .join('\n');
    const prefixes = new Map([...text.matchAll(PREFIX)].map((m) => [m[1], m[2]]));
    // Unknown interpolations become a cut mark: `${toQuery(...)}` ends the
    // route, `${id}` ends it too — the slash left behind stood for the param.
    const resolved = text.replace(/\$\{(\w+)[^}]*\}/g, (_m, name) =>
      prefixes.has(name) ? prefixes.get(name) : '\0'
    );
    const declared = new Set(prefixes.values());
    for (const match of resolved.matchAll(LITERAL)) {
      let raw = match[1];
      if (raw.includes('\0')) {
        // A glued tail (`audit${toQuery(...)}`) is a query string, not a
        // param; a slash before the cut stood for one (`/${id}`).
        const base = raw.split('\0')[0];
        raw = base.endsWith('/') ? `${base.replace(/\/+$/, '')}/{param}` : base;
      }
      // A prefix declaration (`const X = '/v1/users'`) is not a request —
      // its usages resolve through the substitution above.
      if (declared.has(raw)) continue;
      // The generic MSW fallback matches everything by design; a trailing
      // glob in prose (`/v1/fuel/*`) is not a request either.
      if (raw === '/v1/*' || raw.endsWith('/*') || raw === '') continue;
      const route = normalize(raw);
      if (!documented.has(route)) {
        failures.push(`${path.relative(ROOT, file)}: ${raw}`);
      }
    }
  }
}

if (failures.length > 0) {
  console.error(`\n${failures.length} hand-written endpoint(s) missing from openapi.json:\n`);
  for (const f of failures.sort()) console.error(`  ${f}`);
  console.error('\nFix the literal, or regenerate the contract (`pnpm contract`).\n');
  process.exit(1);
}

console.log(`endpoints ok: every hand-written path exists in openapi.json`);
