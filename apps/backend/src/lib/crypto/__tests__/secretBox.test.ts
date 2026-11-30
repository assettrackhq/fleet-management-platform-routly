import { beforeEach, describe, expect, it } from 'vitest';
import {
  isSecretStorageConfigured,
  openSecret,
  partnerScope,
  SecretBoxError,
  sealSecret,
  secretHint,
} from '../secretBox.js';

const TOKEN = 'FlespiToken_abcdefghijklmnopqrstuvwxyz0123456789';

describe('secretBox', () => {
  beforeEach(() => {
    process.env.SECRETS_MASTER_KEY = 'a'.repeat(64);
  });

  it('round-trips a secret under the same scope', () => {
    const sealed = sealSecret(TOKEN, partnerScope('partner-1'));
    expect(sealed).not.toContain(TOKEN);
    expect(openSecret(sealed, partnerScope('partner-1'))).toBe(TOKEN);
  });

  it('seals the same secret differently every time', () => {
    const scope = partnerScope('partner-1');
    expect(sealSecret(TOKEN, scope)).not.toBe(sealSecret(TOKEN, scope));
  });

  it('refuses a record moved to another partner', () => {
    // The point of the whole design: an UPDATE that changes partnerId cannot
    // also re-derive the key, so custody has to change in code.
    const sealed = sealSecret(TOKEN, partnerScope('partner-1'));
    expect(() => openSecret(sealed, partnerScope('partner-2'))).toThrow(SecretBoxError);
  });

  it('refuses a secret sealed for another purpose', () => {
    const sealed = sealSecret(TOKEN, { purpose: 'flespi-token', owner: 'partner', id: '7' });
    expect(() => openSecret(sealed, { purpose: 'flespi-token', owner: 'org', id: '7' })).toThrow(
      SecretBoxError
    );
  });

  it('refuses a tampered ciphertext', () => {
    const sealed = sealSecret(TOKEN, partnerScope('partner-1'));
    const parts = sealed.split('.');
    parts[4] = Buffer.from('not the token', 'utf8').toString('base64url');
    expect(() => openSecret(parts.join('.'), partnerScope('partner-1'))).toThrow(SecretBoxError);
  });

  it('refuses a malformed envelope', () => {
    expect(() => openSecret('v1.only.three.parts', partnerScope('p'))).toThrow(
      'Sealed secret is malformed'
    );
  });

  it('refuses to open under a different master key', () => {
    const sealed = sealSecret(TOKEN, partnerScope('partner-1'));
    process.env.SECRETS_MASTER_KEY = 'b'.repeat(64);
    expect(() => openSecret(sealed, partnerScope('partner-1'))).toThrow(SecretBoxError);
  });

  it('reports an unusable master key rather than sealing with a short one', () => {
    process.env.SECRETS_MASTER_KEY = 'abcd';
    expect(isSecretStorageConfigured()).toBe(false);
    expect(() => sealSecret(TOKEN, partnerScope('p'))).toThrow(/at least 32/);

    process.env.SECRETS_MASTER_KEY = '';
    expect(isSecretStorageConfigured()).toBe(false);
    expect(() => sealSecret(TOKEN, partnerScope('p'))).toThrow(/openssl rand -hex 32/);
  });

  it('accepts a base64 master key', () => {
    process.env.SECRETS_MASTER_KEY = Buffer.alloc(32, 7).toString('base64');
    const sealed = sealSecret(TOKEN, partnerScope('partner-1'));
    expect(openSecret(sealed, partnerScope('partner-1'))).toBe(TOKEN);
  });

  it('hints at the tail only', () => {
    expect(secretHint(TOKEN)).toBe('••••6789');
    expect(secretHint('ab')).toBe('••••');
  });

  it('refuses to seal nothing', () => {
    expect(() => sealSecret('', partnerScope('p'))).toThrow(/empty/);
  });
});
