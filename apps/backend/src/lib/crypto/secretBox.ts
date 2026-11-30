import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { config } from '../../config/env.js';

/**
 * Secrets this platform stores on behalf of someone else, sealed at rest.
 *
 * A partner's Flespi token is not a password — we have to send it to Flespi, so
 * it cannot be hashed the way `ApiKey` hashes its own keys. It has to come back
 * out in plaintext, which makes it the one class of secret in the database that
 * needs real encryption rather than a digest.
 *
 * AES-256-GCM, with the data key derived per record by HKDF-SHA256 from one
 * master key in the environment. Two things matter about the derivation:
 *
 *   * The salt is random per seal, so two partners holding the same token do not
 *     produce the same ciphertext, and resealing the same token produces a new
 *     one.
 *   * The scope — what the secret belongs to — is an *input to the key*, not
 *     just an authenticated label. Moving a row from one partner to another with
 *     an `UPDATE` therefore yields a ciphertext nobody can open: changing custody
 *     has to be a reseal in code, which is where the audit record gets written.
 *     This is the lesson from the GMTC keyring, where the first version named the
 *     tenant in the AAD only and a SQL move looked like it had worked.
 */

const VERSION = 1;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_BYTES = 32;
const TAG_BYTES = 16;
const ALGORITHM = 'aes-256-gcm';
const MIN_MASTER_BYTES = 32;

/** What a sealed secret belongs to. Every part is bound into the data key. */
export interface SecretScope {
  /** What the secret is for, e.g. `flespi-token`. */
  purpose: string;
  /** What kind of thing owns it, e.g. `partner`. */
  owner: string;
  /** That thing's id. */
  id: string;
}

/** The only scope in use today, named once so call sites cannot mistype it. */
export function partnerScope(partnerId: string): SecretScope {
  return { purpose: 'flespi-token', owner: 'partner', id: partnerId };
}

export class SecretBoxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SecretBoxError';
  }
}

/**
 * The master key, 32 bytes or more, hex or base64.
 *
 * Read on every call rather than memoized: tests set it per case, and the cost
 * is a parse of a 64-character string against an HKDF and an AES set-up.
 */
function masterKey(): Buffer {
  const raw = config.SECRETS_MASTER_KEY?.trim();
  if (!raw) {
    throw new SecretBoxError(
      'SECRETS_MASTER_KEY is not set; generate one with `openssl rand -hex 32`'
    );
  }

  const key =
    /^[0-9a-f]+$/i.test(raw) && raw.length % 2 === 0
      ? Buffer.from(raw, 'hex')
      : Buffer.from(raw, 'base64');

  if (key.length < MIN_MASTER_BYTES) {
    throw new SecretBoxError(
      `SECRETS_MASTER_KEY decodes to ${key.length} bytes; at least ${MIN_MASTER_BYTES} are required`
    );
  }
  return key;
}

/** True when sealing is possible at all, for a route that would rather 503. */
export function isSecretStorageConfigured(): boolean {
  try {
    masterKey();
    return true;
  } catch {
    return false;
  }
}

/**
 * The HKDF info string. It names what the number is as well as what it is for,
 * because `partner=7` and `org=7` must not derive the same key.
 */
function info(scope: SecretScope, version: number): Buffer {
  return Buffer.from(
    `routly-secret|v=${version}|p=${scope.purpose}|${scope.owner}=${scope.id}`,
    'utf8'
  );
}

function derive(salt: Buffer, scope: SecretScope, version: number): Buffer {
  return Buffer.from(hkdfSync('sha256', masterKey(), salt, info(scope, version), KEY_BYTES));
}

const b64 = (buffer: Buffer) => buffer.toString('base64url');

/** `v<n>.<salt>.<iv>.<tag>.<ciphertext>`, every part base64url. */
export function sealSecret(plaintext: string, scope: SecretScope): string {
  if (plaintext === '') throw new SecretBoxError('Refusing to seal an empty secret');

  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, derive(salt, scope, VERSION), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);

  return [`v${VERSION}`, b64(salt), b64(iv), b64(cipher.getAuthTag()), b64(ciphertext)].join('.');
}

/**
 * Open a sealed secret. Throws when the envelope is malformed, when the master
 * key is wrong, or when the scope does not match the one it was sealed under —
 * all of which surface as the same authentication failure, by design.
 */
export function openSecret(envelope: string, scope: SecretScope): string {
  const parts = envelope.split('.');
  if (parts.length !== 5) throw new SecretBoxError('Sealed secret is malformed');

  const [tag, rawSalt, rawIv, rawAuthTag, rawCiphertext] = parts;
  const version = Number.parseInt(tag.replace(/^v/, ''), 10);
  if (!tag.startsWith('v') || !Number.isInteger(version)) {
    throw new SecretBoxError('Sealed secret carries no version');
  }

  const salt = Buffer.from(rawSalt, 'base64url');
  const iv = Buffer.from(rawIv, 'base64url');
  const authTag = Buffer.from(rawAuthTag, 'base64url');
  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES || authTag.length !== TAG_BYTES) {
    throw new SecretBoxError('Sealed secret is malformed');
  }

  const decipher = createDecipheriv(ALGORITHM, derive(salt, scope, version), iv);
  decipher.setAuthTag(authTag);

  try {
    return Buffer.concat([
      decipher.update(Buffer.from(rawCiphertext, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    // Deliberately no detail: a caller cannot tell a wrong key from a wrong
    // scope from a tampered record, and should not be able to.
    throw new SecretBoxError('Could not open the sealed secret');
  }
}

/**
 * The tail of a secret, for a console that has to say which token is stored
 * without being able to show it. Four characters of a Flespi token is not
 * enough to narrow a 64-character alphabet usefully.
 */
export function secretHint(plaintext: string): string {
  return plaintext.length <= 4 ? '••••' : `••••${plaintext.slice(-4)}`;
}
