/**
 * Write the OpenAPI document this server describes to a file.
 *
 *   pnpm --filter @routly/backend openapi > /dev/null   # writes packages/sdk/openapi.json
 *   pnpm --filter @routly/backend openapi --out spec.json
 *   pnpm --filter @routly/backend openapi --check        # fails if it drifted
 *
 * The spec is not hand-written and must not be: it comes from the Zod schemas
 * on the routes, which means it cannot describe a field the server does not
 * have. Committing the generated file is what lets a consumer read the API
 * without running it, and what lets CI notice a route that changed shape.
 *
 * This boots the whole app, but in test mode and against nothing: Redis is the
 * in-memory stand-in the plugin uses under NODE_ENV=test, and Prisma connects
 * lazily, so an unreachable DATABASE_URL costs a logged warning and nothing
 * else. Needing a live Redis and a database URL would make it the step
 * every session skips — and a stale contract is the commonest red CI run.
 * Booted this way it writes the same document, and runs on any machine.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUT = path.resolve(HERE, '../../../packages/sdk/openapi.json');

const args = process.argv.slice(2);
const check = args.includes('--check');
const outIndex = args.indexOf('--out');
const out = outIndex === -1 ? DEFAULT_OUT : path.resolve(args[outIndex + 1]);

/**
 * Give shared schemas their names back.
 *
 * `@fastify/swagger` files schemas registered with `fastify.addSchema` under
 * generated `def-N` keys, keeping the `$id` as the schema's `title` — so the
 * SDK would type the groups tree as `def-0`. Rename every such key to its
 * title and rewrite the `$ref`s pointing at it, so generated types read like
 * the domain (`GroupTreeNode`).
 */
function renameTitledComponents(spec: Awaited<ReturnType<FastifyInstance['swagger']>>) {
  const schemas = (spec as { components?: { schemas?: Record<string, unknown> } }).components
    ?.schemas;
  if (!schemas) return;
  const renames: Array<[from: string, to: string]> = [];
  for (const [key, schema] of Object.entries(schemas)) {
    const title = (schema as { title?: unknown } | null)?.title;
    if (
      key.startsWith('def-') &&
      typeof title === 'string' &&
      /^[A-Za-z][A-Za-z0-9]*$/.test(title) &&
      !(title in schemas)
    ) {
      renames.push([key, title]);
      schemas[title] = schema;
      delete schemas[key];
    }
  }
  if (renames.length === 0) return;
  const rewrite = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) rewrite(item);
      return;
    }
    if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (k === '$ref' && typeof v === 'string') {
          for (const [from, to] of renames) {
            if (v === `#/components/schemas/${from}`) {
              (node as Record<string, unknown>)[k] = `#/components/schemas/${to}`;
            }
          }
        } else {
          rewrite(v);
        }
      }
    }
  };
  rewrite(spec);
}

// The swagger plugin is only registered when docs are on, and in production
// they are off by default — so ask for them rather than depending on NODE_ENV.
process.env.ENABLE_API_DOCS = 'true';
process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??= 'postgresql://openapi:openapi@127.0.0.1:1/openapi';
process.env.BETTER_AUTH_SECRET ??= 'openapi-generation-not-a-secret-0000000000';

// Imported after the environment is set: modules read it as they load.
const { buildApp } = await import('../src/app.js');

const app = await buildApp({ logger: false });
await app.ready();
const spec = app.swagger();
await app.close();

// The version travels with the repository, not with whichever machine
// generated the file, or every developer's run would be a diff.
const pkg = JSON.parse(readFileSync(path.resolve(HERE, '../package.json'), 'utf8'));
spec.info.version = pkg.version;

renameTitledComponents(spec);

// Two spaces and a trailing newline: the same shape Biome would write, so the
// file does not fight the formatter, and a real change is legible in a diff.
const serialized = `${JSON.stringify(spec, null, 2)}\n`;

if (check) {
  const current = readFileSync(out, 'utf8');
  if (current === serialized) {
    console.error(`${path.relative(process.cwd(), out)} is up to date`);
    process.exit(0);
  }
  writeFileSync(out, serialized);
  console.error(`${path.relative(process.cwd(), out)} is out of date — regenerated it.`);
  spawnSync('git', ['--no-pager', 'diff', '--stat', '--', out], { stdio: 'inherit' });
  process.exit(1);
}

writeFileSync(out, serialized);
const routes = Object.keys(spec.paths ?? {}).length;
console.error(`wrote ${routes} paths to ${path.relative(process.cwd(), out)}`);
