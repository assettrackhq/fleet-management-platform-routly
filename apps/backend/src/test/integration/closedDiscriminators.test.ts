import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createScriptPrismaClient } from '../../../prisma/client.js';

const integration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;
const prisma = createScriptPrismaClient();

integration('Database discriminator values', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.each([
    ['job', 'kind', 'report.generate', 'JobKind'],
    ['device', 'provider', 'generic', 'TelemetryProvider'],
    ['device_command', 'provider', 'traccar', 'TelemetryProvider'],
    ['partner_credential', 'provider', 'flespi', 'PartnerProvider'],
  ])(
    'rejects unknown %s.%s values at the database boundary',
    async (table, column, valid, name) => {
      // PostgreSQL resolves the assignment's type even without matching rows.
      // This exercises the actual migrated columns without unrelated FK fixtures.
      const update = (value: string) =>
        prisma.$executeRawUnsafe(`UPDATE "${table}" SET "${column}" = '${value}' WHERE FALSE`);
      await expect(update(valid)).resolves.toBe(0);
      await expect(update('unknown-discriminator')).rejects.toThrow(
        new RegExp(`invalid input value for enum "?${name}"?: "unknown-discriminator"`)
      );
    }
  );
});
