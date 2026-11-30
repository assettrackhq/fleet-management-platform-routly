import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sealSecret } from '../../../lib/crypto/secretBox.js';
import { openDeviceSecret, writeDeviceSecret } from '../secrets.js';

const log = { warn: vi.fn() };
const ORIGINAL_KEY = process.env.SECRETS_MASTER_KEY;

describe('device secrets', () => {
  beforeEach(() => {
    process.env.SECRETS_MASTER_KEY = 'a'.repeat(64);
    log.warn.mockClear();
  });
  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.SECRETS_MASTER_KEY;
    else process.env.SECRETS_MASTER_KEY = ORIGINAL_KEY;
  });

  it('refuses a legacy vehicle-scoped password at runtime', () => {
    const ciphertext = sealSecret('4321', {
      purpose: 'tracker-password',
      owner: 'vehicle',
      id: 'veh_1',
    });
    expect(openDeviceSecret({ deviceId: 'dev_1', key: 'password', ciphertext }, log)).toBeNull();
    expect(log.warn).toHaveBeenCalledWith(
      { deviceId: 'dev_1', key: 'password' },
      expect.stringContaining('treating as missing')
    );
  });

  it('seals under the device on write, and answers null once the key rotates', async () => {
    const stored: Record<string, unknown>[] = [];
    const prisma = {
      device: { findUniqueOrThrow: async () => ({ organizationId: 'org_1' }) },
      deviceSecret: {
        upsert: async (args: {
          create: Record<string, unknown>;
          update: Record<string, unknown>;
        }) => stored.push(args.create, args.update),
        deleteMany: async () => ({ count: 0 }),
      },
    };
    await writeDeviceSecret(prisma as never, 'dev_1', 'password', '9876');
    const [created, updated] = stored;
    expect(updated.ciphertext).toBe(created.ciphertext);
    const row = {
      deviceId: 'dev_1',
      key: 'password',
      ciphertext: created?.ciphertext as string,
    };
    expect(row.ciphertext).not.toContain('9876');
    expect(openDeviceSecret(row, log)).toBe('9876');

    process.env.SECRETS_MASTER_KEY = 'b'.repeat(64);
    expect(openDeviceSecret(row, log)).toBeNull();
  });
});
