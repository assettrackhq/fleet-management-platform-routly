// Lives under `scripts/lib/`, not `src/config/`, because `create-admin.ts` runs
// inside the production image, which ships no `src/`. The server's config parse
// (`src/config/env.ts`) imports it from here, so both apply one rule.

/** Shortest secret production accepts, in characters; `openssl rand -hex 32` gives 64. */
const AUTH_SECRET_MIN_LENGTH = 32;

// Values that ship in this repository's example files and compose defaults, plus
// Better Auth's own built-in default. Anyone can read them, so anyone could sign
// a session with them.
const PLACEHOLDER_SECRETS = new Set([
  'change_me_in_production',
  'change-me-to-a-random-secret',
  'generate_with_openssl_rand_hex_32',
  'better-auth-secret-12345678901234567890',
]);

/**
 * Why `BETTER_AUTH_SECRET` cannot sign production sessions, or `undefined` when
 * it can. Outside production any value, including none, is accepted.
 */
export function authSecretProblem(
  nodeEnv: string | undefined,
  secret: string | undefined
): string | undefined {
  if (nodeEnv !== 'production') return undefined;
  const fix = 'generate one with: openssl rand -hex 32';
  const value = secret?.trim() ?? '';
  if (!value) return `required in production; ${fix}`;
  if (PLACEHOLDER_SECRETS.has(value) || /^change[-_]?me/i.test(value)) {
    return `is a published placeholder and must not be used in production; ${fix}`;
  }
  if (value.length < AUTH_SECRET_MIN_LENGTH) {
    return `must be at least ${AUTH_SECRET_MIN_LENGTH} characters in production; ${fix}`;
  }
  return undefined;
}
