import { z } from 'zod';

export const raw = z.string().optional();
export const exactTrue = raw.transform((value) => value === 'true');
export const unlessFalse = raw.transform((value) => value !== 'false');

// These intentionally preserve permissive legacy parsing, including numeric
// prefixes for parseInt and fallback-on-invalid where the caller had one.
export const integer = (fallback: number) =>
  raw.transform((value, ctx) => {
    const parsed = parseInt(value || String(fallback), 10);
    if (!Number.isFinite(parsed)) {
      ctx.addIssue({ code: 'custom', message: 'must have a base-10 integer prefix' });
      return z.NEVER;
    }
    return parsed;
  });
export const numeric = (fallback: number) =>
  raw.transform((value) => {
    if (!value) return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  });
export const positive = (fallback: number) =>
  raw.transform((value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  });
export const bufferInteger = (fallback: number, min: number) =>
  raw.transform((value) => {
    if (value === undefined) return fallback;
    const parsed = parseInt(value, 10);
    return Number.isNaN(parsed) || parsed < min ? fallback : parsed;
  });

export const orDefault = (fallback: string) => raw.transform((value) => value || fallback);
export const trimmedDefault = (fallback: string) =>
  raw.transform((value) => value?.trim() || fallback);
export const smtpInteger = (fallback: number) =>
  raw.transform((value) => {
    const parsed = Number.parseInt(value ?? '', 10);
    return Number.isFinite(parsed) && parsed > 0 && parsed <= 65535 ? parsed : fallback;
  });
export const smtpBoolean = raw.transform((value) =>
  value === undefined || value === '' ? undefined : value === 'true' || value === '1'
);
export const switchOverride = raw.transform((value) =>
  value === 'true' ? true : value === 'false' ? false : undefined
);
export const fuelPrice = raw.transform((value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
});
export const offlineMinutes = positive(10).transform((value) =>
  Math.min(1440, Math.max(1, Math.round(value)))
);
export const retentionDays = raw.transform((value) => {
  const parsed = Number(value ?? 7);
  return Number.isFinite(parsed) && parsed > 0 ? Math.ceil(parsed) : 7;
});
export const cachePrecision = numeric(8).transform((value) =>
  Math.min(12, Math.max(4, Math.round(value)))
);
