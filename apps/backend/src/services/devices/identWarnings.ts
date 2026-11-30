import { expectsImei, isValidImei, parseTelemetryTimestamp } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

export const identWarningSchema = z.discriminatedUnion('code', [
  z.object({ code: z.literal('IDENT_FORMAT') }),
  z.object({ code: z.literal('IDENT_REPORTING'), lastSeenAt: z.iso.datetime() }),
  z.object({ code: z.literal('IDENT_SILENT') }),
  z.object({ code: z.literal('IDENT_CHANGED') }),
]);

interface Identity {
  ident: string | null;
  deviceType: { vendor: string; protocol: string | null } | null;
}

/** Diagnostics must never turn a successful device write into an error. */
export async function identWarnings(
  fastify: FastifyInstance,
  saved: Identity,
  old: { ident: string | null } | null
): Promise<z.infer<typeof identWarningSchema>[]> {
  const warnings: z.infer<typeof identWarningSchema>[] = [];
  if (expectsImei(saved.deviceType) && !isValidImei(saved.ident ?? ''))
    warnings.push({ code: 'IDENT_FORMAT' });
  const oldIdent = old?.ident;
  try {
    const changed = !!oldIdent && oldIdent !== saved.ident;
    const receivedBefore = changed
      ? await fastify.telemetry.getLatestPositionByIdent(oldIdent)
      : null;
    if (receivedBefore) warnings.push({ code: 'IDENT_CHANGED' });
    const latest = saved.ident
      ? await fastify.telemetry.getLatestPositionByIdent(saved.ident)
      : null;
    const lastSeen = parseTelemetryTimestamp(latest?.timestamp);
    if (!lastSeen) warnings.push({ code: 'IDENT_SILENT' });
    else if (!old || old.ident !== saved.ident)
      warnings.push({
        code: 'IDENT_REPORTING',
        lastSeenAt: lastSeen.toISOString(),
      });
  } catch (err) {
    fastify.log.warn({ err }, 'Could not compute tracker identity diagnostics');
  }
  return warnings;
}
