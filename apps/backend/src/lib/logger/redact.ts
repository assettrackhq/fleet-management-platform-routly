const REDACTED_VALUE = '[REDACTED]';

export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'headers.authorization',
  'headers.cookie',
  'password',
  // A vehicle's tracker password (#108): audited as changed, never as itself.
  'devicePassword',
  'token',
  'apiKey',
  'secret',
  'email',
  'phone',
  'address',
  'creditCard',
  'bankAccount',
];

const REDACT_KEY_NAMES = new Set(REDACT_PATHS.map((path) => path.split('.').pop() || path));

const REDACT_PATTERNS = [
  /eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g,
  /[a-zA-Z0-9]{32,}/g,
  /([a-zA-Z0-9._-]+)@([a-zA-Z0-9._-]+)/g,
];

export function redactString(value: string): string {
  let redacted = value;
  redacted = redacted.replace(REDACT_PATTERNS[0], REDACTED_VALUE);
  redacted = redacted.replace(REDACT_PATTERNS[1], REDACTED_VALUE);
  redacted = redacted.replace(REDACT_PATTERNS[2], (_match, user) => `${user}@***`);
  return redacted;
}

export function redactObject<T>(value: T): T {
  return redactValue(value, '') as T;
}

function shouldRedactKey(path: string, key: string): boolean {
  return REDACT_PATHS.includes(path) || REDACT_KEY_NAMES.has(key);
}

function redactValue(value: unknown, path: string): unknown {
  if (typeof value === 'string') {
    return redactString(value);
  }

  if (Array.isArray(value)) {
    return value.map((entry, index) => redactValue(entry, `${path}[${index}]`));
  }

  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      const nextPath = path ? `${path}.${key}` : key;
      if (shouldRedactKey(nextPath, key)) {
        result[key] = REDACTED_VALUE;
      } else {
        result[key] = redactValue(entry, nextPath);
      }
    }
    return result;
  }

  return value;
}
