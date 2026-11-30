#!/usr/bin/env node
/**
 * The API document must be usable by an agent, not only by a human with the
 * source open.
 *
 * MCP generators, ChatGPT Actions and Copilot Studio build one tool per
 * operation from `operationId`, `summary` and the parameter descriptions. A
 * missing operationId makes the tool unnamed or unstable, a missing description
 * leaves the model guessing what `id` or `status` mean.
 *
 * Fails (exit 1, offenders listed) when, in `packages/sdk/openapi.json`:
 * - an operation has no `operationId`, or one derived from its path by the
 *   transform fallback (`x-operation-id-generated`) instead of named in the route;
 * - an operationId is used twice;
 * - an operation has no `summary`;
 * - a path or query parameter has no `description`;
 * - an operation uses a tag the document does not declare.
 *
 * Runs in CI as part of `pnpm boundaries`. Regenerate first with `pnpm openapi`.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const document = JSON.parse(readFileSync(path.join(ROOT, 'packages/sdk/openapi.json'), 'utf8'));

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch'];
const declaredTags = new Set((document.tags ?? []).map((tag) => tag.name));

const missing = { operationId: [], generated: [], summary: [], parameter: [], tag: [] };
const seen = new Map();
let operations = 0;

for (const [route, item] of Object.entries(document.paths ?? {})) {
  const shared = item.parameters ?? [];
  for (const method of METHODS) {
    const operation = item[method];
    if (!operation) continue;
    operations += 1;
    const label = `${method.toUpperCase()} ${route}`;

    if (!operation.operationId) {
      missing.operationId.push(label);
    } else {
      if (operation['x-operation-id-generated']) {
        missing.generated.push(`${label} (${operation.operationId})`);
      }
      seen.set(operation.operationId, [...(seen.get(operation.operationId) ?? []), label]);
    }
    if (!operation.summary) missing.summary.push(label);

    for (const param of [...shared, ...(operation.parameters ?? [])]) {
      if ((param.in === 'path' || param.in === 'query') && !param.description) {
        missing.parameter.push(`${label} ${param.in} "${param.name}"`);
      }
    }
    for (const tag of operation.tags ?? []) {
      if (!declaredTags.has(tag)) missing.tag.push(`${label} tag "${tag}"`);
    }
  }
}

const duplicates = [...seen].filter(([, labels]) => labels.length > 1);

const sections = [
  ['no operationId', missing.operationId],
  ['operationId generated from the path (name it in the route schema)', missing.generated],
  ['duplicate operationId', duplicates.map(([id, labels]) => `${id}: ${labels.join(', ')}`)],
  ['no summary', missing.summary],
  ['path/query parameter without description', missing.parameter],
  ['undeclared tag', missing.tag],
];

const LIMIT = process.argv.includes('--all') ? Infinity : 25;
let failed = 0;
for (const [title, offenders] of sections) {
  if (offenders.length === 0) continue;
  failed += offenders.length;
  console.error(`\n${title} (${offenders.length}):`);
  for (const offender of offenders.slice(0, LIMIT)) console.error(`  ${offender}`);
  if (offenders.length > LIMIT) console.error(`  ... and ${offenders.length - LIMIT} more (--all)`);
}

if (failed > 0) {
  console.error(`\ncheck-openapi: ${failed} problem(s) across ${operations} operations`);
  process.exit(1);
}
console.log(`check-openapi: ${operations} operations OK`);
