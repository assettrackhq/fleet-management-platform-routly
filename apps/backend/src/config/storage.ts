import { integer, orDefault, raw, unlessFalse } from './parsers.js';

export const storageSchema = {
  REDIS_HOST: orDefault('localhost').describe('Redis host when no full URL is given.'),
  REDIS_MOCK: unlessFalse.describe(
    'Anything but `false` keeps the fake Redis client in tests. Only the exact string false disables it; default true (environment gates still apply).'
  ),
  REDIS_PASSWORD: raw.describe('Redis password. Default: unset.'),
  REDIS_PORT: integer(6379).describe(
    'Redis port when no full URL is given. Default 6379; preserves numeric-prefix parsing; invalid input fails validation.'
  ),
  REDIS_URL: raw.describe('Full Redis URL; overrides host, port and password. Default: unset.'),
  CLICKHOUSE_DATABASE: orDefault('routly').describe('ClickHouse database name.'),
  CLICKHOUSE_HOST: orDefault('localhost').describe('ClickHouse host when no full URL is given.'),
  CLICKHOUSE_MOCK: unlessFalse.describe(
    'Anything but `false` keeps the fake ClickHouse client in tests. Only the exact string false disables it; default true (environment gates still apply).'
  ),
  CLICKHOUSE_PASSWORD: orDefault('').describe('ClickHouse password.'),
  CLICKHOUSE_PORT: integer(8123).describe(
    'ClickHouse HTTP port when no full URL is given. Default 8123; preserves numeric-prefix parsing; invalid input fails validation.'
  ),
  CLICKHOUSE_URL: raw.describe('Full ClickHouse URL; overrides host and port. Default: unset.'),
  CLICKHOUSE_USER: orDefault('default').describe('ClickHouse user.'),
  DATABASE_URL: raw.describe(
    'Postgres connection string for Prisma. Default: unset; required when creating the Prisma client.'
  ),
  STORAGE_DIR: raw.describe(
    'Private maintenance attachment storage directory. Default: storage under process.cwd(); empty string retained.'
  ),
  TELEMETRY_BACKEND: raw.describe(
    'Telemetry store. Switching does not migrate stored points. Default: clickhouse; only exact postgres selects Postgres.'
  ),
};
