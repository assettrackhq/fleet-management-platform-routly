import { z } from 'zod';
import { authSecretProblem } from '../../scripts/lib/authSecret.js';
import { geocodingSchema } from './geocoding.js';
import { identitySchema } from './identity.js';
import { serverSchema } from './server.js';
import { storageSchema } from './storage.js';
import { telemetrySchema } from './telemetry.js';
import { webhooksSchema } from './webhooks.js';

const envSchema = z
  .object({
    ...serverSchema,
    ...storageSchema,
    ...identitySchema,
    ...telemetrySchema,
    ...geocodingSchema,
    ...webhooksSchema,
  })
  .superRefine((value, ctx) => {
    const problem = authSecretProblem(value.NODE_ENV, value.BETTER_AUTH_SECRET);
    if (problem) ctx.addIssue({ code: 'custom', path: ['BETTER_AUTH_SECRET'], message: problem });
  })
  .transform((value) => ({
    ...value,
    LOG_PRETTY:
      value.LOG_PRETTY === 'true' ||
      value.LOG_PRETTY === '1' ||
      (value.NODE_ENV !== 'production' && value.LOG_PRETTY !== 'false'),
    LOG_LEVEL: value.LOG_LEVEL || (value.NODE_ENV === 'production' ? 'info' : 'debug'),
    APP_VERSION: value.APP_VERSION || value.npm_package_version || '0.0.0',
    SMTP_SECURE: value.SMTP_SECURE ?? value.SMTP_PORT === 465,
    JOB_RUNNER: value.JOB_RUNNER ?? value.NODE_ENV !== 'test',
    OFFLINE_MONITOR: value.OFFLINE_MONITOR ?? value.NODE_ENV !== 'test',
  }));
export type EnvConfig = z.infer<typeof envSchema>;

/** Parse all known variables, reporting every failure without exposing secrets. */
function loadConfig(env: NodeJS.ProcessEnv = process.env): EnvConfig {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    throw new Error(
      `Invalid backend environment:\n${result.error.issues
        .map((issue) => `- ${issue.path.join('.')}: ${issue.message}`)
        .join('\n')}`
    );
  }
  return result.data;
}

let cached: EnvConfig | undefined;
let previous: Array<string | undefined> = [];
const keys = Object.keys({
  ...serverSchema,
  ...storageSchema,
  ...identitySchema,
  ...telemetrySchema,
  ...geocodingSchema,
  ...webhooksSchema,
}) as Array<keyof EnvConfig>;

/** Cache once at runtime; detect post-import environment changes only in tests. */
export function getConfig(): EnvConfig {
  if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
    cached ??= loadConfig();
    return cached;
  }

  const values = keys.map((key) => process.env[key]);
  if (!cached || values.some((value, index) => value !== previous[index])) {
    const next = loadConfig();
    previous = values;
    cached = next;
  }
  return cached;
}

/** Lazy cached accessor: importing a module does not freeze its environment. */
export const config = new Proxy({} as EnvConfig, {
  get(_target, property: keyof EnvConfig) {
    return getConfig()[property];
  },
});
