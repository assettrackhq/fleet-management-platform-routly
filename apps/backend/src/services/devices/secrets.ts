import type { Prisma } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import { openSecret, type SecretScope, sealSecret } from '../../lib/crypto/secretBox.js';

/** The key the tracker's own password is stored under. */
export const PASSWORD_KEY = 'password';

/** A device secret is sealed under the device and the property it fills. */
function deviceScope(deviceId: string, key: string): SecretScope {
  return { purpose: `device-secret:${key}`, owner: 'device', id: deviceId };
}

interface SecretRow {
  deviceId: string;
  key: string;
  ciphertext: string;
}

/**
 * The plaintext of one stored secret, or null when it does not open (a
 * rotated master key): whatever reads it must still load when the secret
 * cannot. Legacy vehicle-scoped passwords must be entered again on the device.
 */
export function openDeviceSecret(
  row: SecretRow,
  log: Pick<FastifyBaseLogger, 'warn'>
): string | null {
  try {
    return openSecret(row.ciphertext, deviceScope(row.deviceId, row.key));
  } catch {
    log.warn(
      { deviceId: row.deviceId, key: row.key },
      'Device secret cannot be opened; treating as missing. Re-enter it on the device.'
    );
    return null;
  }
}

/**
 * Stores, replaces or (for null or empty) removes one secret. Every write
 * seals under the device, which is how a copied password leaves its
 * vehicle's scope behind.
 */
export async function writeDeviceSecret(
  prisma: Pick<Prisma.TransactionClient, 'deviceSecret' | 'device'>,
  deviceId: string,
  key: string,
  value: string | null
): Promise<void> {
  if (!value) {
    await prisma.deviceSecret.deleteMany({ where: { deviceId, key } });
    return;
  }
  const { organizationId } = await prisma.device.findUniqueOrThrow({
    where: { id: deviceId },
    select: { organizationId: true },
  });
  // A pool device nobody owns yet has no tenant to seal a secret under.
  if (!organizationId) throw new Error('A device without an organisation cannot hold secrets');
  const ciphertext = sealSecret(value, deviceScope(deviceId, key));
  await prisma.deviceSecret.upsert({
    where: { deviceId_key: { deviceId, key } },
    create: { organizationId, deviceId, key, ciphertext },
    update: { ciphertext },
  });
}
