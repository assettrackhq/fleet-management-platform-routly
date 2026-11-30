import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCHEMA_DIR } from '../../../../scripts/lib/clickhouseSchema.js';

/**
 * Where `docker/clickhouse/users.xml` may be mounted, and nowhere else.
 *
 * That file adds `<networks>` to the built-in `default` account and declares no
 * authentication element, on the assumption that something else already has.
 * The image's entrypoint deletes the account instead — it writes
 * `<default remove="remove"/>` into `users.d/default-user.xml` — as soon as any
 * of CLICKHOUSE_USER is not `default`, CLICKHOUSE_PASSWORD is set, or
 * CLICKHOUSE_DEFAULT_ACCESS_MANAGEMENT is not 0. `users.d` loads alphabetically,
 * so `default-user.xml` merges first and this file then puts `default` back with
 * no way to authenticate as it, and ClickHouse refuses to start:
 *
 *   Code: 36. DB::Exception: Either 'password' or 'password_sha256_hex' or ...
 *   or 'no_password' ... must be specified for user default
 *
 * The mount was added to `docker-compose.yml` and `docker-compose.prod.yml` on
 * the reasoning that a security control belongs in production most of all. It
 * does — but this one is not a control there: production runs a named user, so
 * the account is gone rather than restricted, which is stronger. Development is
 * the only compose file that publishes 8123 and 9000 to the host, the only one
 * that keeps a passwordless `default`, and so the only one where this both works
 * and does anything.
 */

const DEPLOY_DIR = path.dirname(path.dirname(SCHEMA_DIR));

/** The `clickhouse:` service of one compose file, or null if it has none. */
function clickhouseService(file: string): string | null {
  const lines = readFileSync(path.join(DEPLOY_DIR, file), 'utf8').split('\n');
  const start = lines.findIndex((line) => /^ {2}clickhouse:\s*$/.test(line));
  if (start === -1) return null;

  // Up to the next key at the same indent, which is the next service.
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^ {2}\S/.test(line));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
}

/** `KEY: value` or `- KEY=value`, whichever the file uses. */
function envValue(block: string, key: string): string | null {
  const match = new RegExp(`^\\s*(?:- )?${key}\\s*[:=]\\s*(.*)$`, 'm').exec(block);
  if (!match) return null;
  return match[1].trim().replace(/^['"]|['"]$/g, '');
}

const composeFiles = readdirSync(DEPLOY_DIR).filter((name) =>
  /^docker-compose.*\.ya?ml$/.test(name)
);

describe('the users.xml mount', () => {
  it('finds the compose files at all', () => {
    // A path that stops resolving would make every assertion below vacuous.
    expect(composeFiles.length).toBeGreaterThanOrEqual(3);
    expect(composeFiles.some((file) => clickhouseService(file) !== null)).toBe(true);
  });

  for (const file of composeFiles) {
    const block = clickhouseService(file);
    if (!block?.includes('users.d/users.xml')) continue;

    it(`${file} keeps the default account the mount needs`, () => {
      // Literally `default`, not `${CLICKHOUSE_USER:-default}`: an interpolation
      // is whatever the operator sets, and the wrong value does not degrade the
      // ACL, it stops the container starting.
      expect(envValue(block, 'CLICKHOUSE_USER')).toBe('default');
      expect(envValue(block, 'CLICKHOUSE_PASSWORD') ?? '').toBe('');
      expect(envValue(block, 'CLICKHOUSE_DEFAULT_ACCESS_MANAGEMENT') ?? '0').toBe('0');
    });
  }

  it('is mounted where it is worth having', () => {
    // Development publishes the ClickHouse ports to the host; if this stops
    // being mounted there, the passwordless account is reachable from anywhere
    // the host is.
    const dev = clickhouseService('docker-compose.dev.yml');
    expect(dev).toContain('users.d/users.xml');
  });
});
