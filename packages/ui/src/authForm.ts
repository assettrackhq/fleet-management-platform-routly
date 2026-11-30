/**
 * The sign-in validation contract every surface shares.
 *
 * The two login screens had each hand-rolled this, and the floors had already
 * diverged in what counts as missing. Copy stays per-app (one side is
 * translated, the other is English-only), but what is missing or malformed is
 * decided here, so a floor the server rejects can never pass one form and fail
 * the other.
 */

/** Better Auth's default floor, and what the server will reject below. */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * Deliberately loose. The server decides whether an address exists; this only
 * catches the typo you can see without asking it.
 */
export const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type EmailError = 'required' | 'invalid';
export type PasswordError = 'required' | 'too-short';

export function validateEmail(value: string): EmailError | null {
  if (value.trim() === '') return 'required';
  return EMAIL_SHAPE.test(value.trim()) ? null : 'invalid';
}

export function validatePassword(value: string): PasswordError | null {
  if (value === '') return 'required';
  return value.length < MIN_PASSWORD_LENGTH ? 'too-short' : null;
}
