import {
  exactTrue,
  fuelPrice,
  integer,
  offlineMinutes,
  orDefault,
  positive,
  raw,
  retentionDays,
  switchOverride,
  unlessFalse,
} from './parsers.js';

export const serverSchema = {
  PORT: integer(3001).describe(
    'Port the backend listens on. Default 3001; preserves numeric-prefix parsing; invalid input fails validation.'
  ),
  RATE_LIMIT_ALLOWLIST: raw.describe('IPs skipped by rate limiting. Default: empty list.'),
  RATE_LIMIT_MAX: integer(100).describe(
    'Requests allowed per window. Default 100; preserves numeric-prefix parsing; invalid input fails validation.'
  ),
  RATE_LIMIT_WINDOW: orDefault('1 minute').describe('Window the request cap applies to.'),
  REPORT_RESULT_RETENTION_DAYS: retentionDays.describe(
    'Retention period for report result payloads; organisation settings take priority. Default: 7; Number conversion, finite positive values rounded up.'
  ),
  RESPONSE_CHECK: unlessFalse.describe(
    'Contract checks on responses in non-production environments. Only the exact string false disables it; default true (environment gates still apply).'
  ),
  RETENTION_ENABLED: exactTrue.describe(
    'Turns scheduled deletion of old rows on. Only the exact string true enables it; default false.'
  ),
  HOST: orDefault('0.0.0.0').describe('Interface the backend binds.'),
  INGEST_STALE_AFTER_SECONDS: positive(900).describe(
    'Silence after which ingest health reports stale. Default 900; nonpositive or nonfinite input falls back.'
  ),
  JOB_RUNNER: switchOverride.describe(
    'Set `false` on an instance that should serve requests only and leave `/v1/jobs` work to others; `true` forces it on in tests. Default: on outside test; in test only exact true; exact false disables.'
  ),
  LOG_LEVEL: raw.describe(
    'Log verbosity. Default: info in production, debug otherwise; empty uses default.'
  ),
  LOG_PRETTY: raw.describe(
    'Human-readable log lines instead of JSON. Default: on outside production unless exact false; exact true or 1 enables everywhere.'
  ),
  METRICS_TOKEN: raw.describe('Bearer token required to scrape `/metrics`. Default: unset.'),
  NODE_ENV: raw.describe(
    'Switches production behaviour: docs, bypasses, log defaults. Default: unset; only logger metadata labels it development; do not globally default.'
  ),
  OFFLINE_MONITOR: switchOverride.describe(
    'Runs background vehicle offline-status checks. Default: on outside test; in test only exact true; exact false disables.'
  ),
  OFFLINE_THRESHOLD_MINUTES: offlineMinutes.describe(
    'Silence after which a vehicle reads offline. Default: 10; Number conversion, finite positive values, round and clamp to 1..1440.'
  ),
  npm_package_version: raw.describe(
    'Package-manager version fallback for the logged application version. Default: unset; APP_VERSION takes priority, final fallback 0.0.0.'
  ),
  ADMIN_RATE_LIMIT_MAX: integer(30).describe(
    'Request cap for admin endpoints per window. Default 30; preserves numeric-prefix parsing; invalid input fails validation.'
  ),
  APP_VERSION: raw.describe(
    'Version string the backend reports. Default: npm_package_version, otherwise 0.0.0.'
  ),
  CORS_ORIGIN: raw.describe(
    'Allowed browser origins. Default: HTTP: localhost ports 3000 and 5173; auth: localhost port 3000.'
  ),
  ENABLE_API_DOCS: exactTrue.describe(
    'Exposes Swagger UI and the OpenAPI spec. Only the exact string true enables it; default false.'
  ),
  FUEL_CURRENCY: orDefault('USD')
    .transform((value) => value.trim().toUpperCase() || 'USD')
    .describe('Currency fallback for fuel figures before org settings load.'),
  FUEL_PRICE_PER_LITER: fuelPrice.describe(
    'Price fallback for fuel cost math before org settings load. Default: 0; Number conversion, finite nonnegative values only.'
  ),
  TRUST_PROXY: raw.describe(
    'Which peers may set `X-Forwarded-For`. `false` trusts nothing. Default: loopback, linklocal, uniquelocal; existing resolver handles booleans, numeric warnings and CIDRs.'
  ),
};
