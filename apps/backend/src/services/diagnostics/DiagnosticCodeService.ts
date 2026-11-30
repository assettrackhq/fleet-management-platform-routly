import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { eventTypeOfSlug } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import type { NormalizedMessage } from '../../types/index.js';
import type { GeneratedEvent } from '../events/types.js';
import { describeDtc } from './codeTable.js';
import { type ParsedDtc, parseDtcs } from './parse.js';

const DIAGNOSTIC_SLUG = 'diagnostic_code';
const EVENT_TYPE = eventTypeOfSlug(DIAGNOSTIC_SLUG);

interface CodeState {
  isActive: boolean;
  firstSeenAt: Date;
  lastSeenAt: Date;
  clearedAt: Date | null;
  description: string | null;
  /** Opened in this batch, so its event is still in memory. */
  event?: GeneratedEvent;
}

const keyOf = (dtc: { standard: string; code: string }) => `${dtc.standard}|${dtc.code}`;

/**
 * Fault codes as they come and go (#379).
 *
 * Each message that carries a fault list is the unit's whole answer: a code in
 * it is active, an active code missing from it has cleared. A code appearing
 * (or returning after it cleared) writes one `diagnostic_code` event, which
 * the rest of ingest treats like any other — alerts, webhooks, and, the type
 * being Maintenance-domain, a Detected maintenance record. When the code
 * clears, its event is closed with an end time. A message without the
 * parameter changes nothing. Returns the events to persist.
 */
export async function trackDiagnosticCodes(
  fastify: FastifyInstance,
  messagesByVehicle: Map<string, NormalizedMessage[]>
): Promise<GeneratedEvent[]> {
  const reports = new Map<string, { message: NormalizedMessage; codes: ParsedDtc[] }[]>();
  for (const [vehicleId, messages] of messagesByVehicle) {
    const list = messages.flatMap((message) => {
      const codes = parseDtcs(message.rawData);
      return codes ? [{ message, codes }] : [];
    });
    if (list.length > 0) reports.set(vehicleId, list);
  }
  if (reports.size === 0) return [];

  const type = await fastify.prisma.eventTypeConfig.findUnique({
    where: { slug: DIAGNOSTIC_SLUG },
    select: { id: true, severity: true },
  });
  if (!type) return [];

  const existing = await fastify.prisma.diagnosticCode.findMany({
    where: { vehicleId: { in: [...reports.keys()] } },
  });
  const vehicles = await fastify.prisma.vehicle.findMany({
    where: { id: { in: [...reports.keys()] } },
    select: { id: true, organizationId: true },
  });
  const orgByVehicle = new Map(vehicles.map((v) => [v.id, v.organizationId]));
  const events: GeneratedEvent[] = [];
  const touched: { vehicleId: string; dtc: Pick<ParsedDtc, 'standard' | 'code'> }[] = [];
  const states = new Map<string, CodeState>();
  const stateKey = (vehicleId: string, key: string) => `${vehicleId}|${key}`;
  for (const row of existing) {
    states.set(stateKey(row.vehicleId, keyOf(row)), { ...row });
  }
  const cleared: { vehicleId: string; code: string; at: Date }[] = [];

  for (const [vehicleId, list] of reports) {
    for (const { message, codes } of list) {
      const at = message.timestamp;
      const present = new Set(codes.map(keyOf));

      for (const dtc of codes) {
        const key = stateKey(vehicleId, keyOf(dtc));
        const state = states.get(key);
        touched.push({ vehicleId, dtc });
        if (state?.isActive) {
          state.lastSeenAt = at;
          continue;
        }
        const description = describeDtc(dtc);
        const event: GeneratedEvent = {
          vehicleId,
          type: EVENT_TYPE,
          timestamp: at,
          lat: message.lat ?? undefined,
          lon: message.lon ?? undefined,
          data: {
            eventTypeId: type.id,
            severity: type.severity,
            standard: dtc.standard,
            code: dtc.code,
            description,
            label: description ? `${dtc.code}: ${description}` : dtc.code,
            ...(dtc.spn === undefined ? {} : { spn: dtc.spn, fmi: dtc.fmi }),
          },
        };
        events.push(event);
        states.set(key, {
          isActive: true,
          firstSeenAt: state?.firstSeenAt ?? at,
          lastSeenAt: at,
          clearedAt: null,
          description,
          event,
        });
      }

      for (const [key, state] of states) {
        if (!key.startsWith(`${vehicleId}|`) || !state.isActive) continue;
        const own = key.slice(vehicleId.length + 1);
        if (present.has(own)) continue;
        state.isActive = false;
        state.clearedAt = at;
        const [standard, code] = own.split('|') as [ParsedDtc['standard'], string];
        touched.push({ vehicleId, dtc: { standard, code } });
        if (state.event) state.event.endTimestamp = at;
        else cleared.push({ vehicleId, code, at });
      }
    }
  }

  // One statement per kind of write, whatever the batch holds.
  const rows = [
    ...new Map(
      touched.map(({ vehicleId, dtc }) => [stateKey(vehicleId, keyOf(dtc)), { vehicleId, dtc }])
    ).entries(),
  ].map(([key, { vehicleId, dtc }]) => ({ vehicleId, dtc, state: states.get(key) as CodeState }));
  await fastify.prisma.$transaction([
    fastify.prisma.$executeRaw(Prisma.sql`
      INSERT INTO "diagnostic_code"
        ("id", "organization_id", "vehicle_id", "standard", "code", "description",
         "first_seen_at", "last_seen_at", "cleared_at", "is_active")
      SELECT i, o, v, st, c, d, f, l, cl, a
      FROM unnest(
        ${rows.map(() => randomUUID())}::uuid[],
        ${rows.map((r) => orgByVehicle.get(r.vehicleId))}::uuid[],
        ${rows.map((r) => r.vehicleId)}::uuid[],
        ${rows.map((r) => r.dtc.standard)}::text[],
        ${rows.map((r) => r.dtc.code)}::text[],
        ${rows.map((r) => r.state.description)}::text[],
        ${rows.map((r) => r.state.firstSeenAt)}::timestamptz[],
        ${rows.map((r) => r.state.lastSeenAt)}::timestamptz[],
        ${rows.map((r) => r.state.clearedAt)}::timestamptz[],
        ${rows.map((r) => r.state.isActive)}::boolean[]
      ) AS t(i, o, v, st, c, d, f, l, cl, a)
      ON CONFLICT ("vehicle_id", "standard", "code") DO UPDATE SET
        "description" = EXCLUDED."description",
        "last_seen_at" = EXCLUDED."last_seen_at",
        "cleared_at" = EXCLUDED."cleared_at",
        "is_active" = EXCLUDED."is_active"
    `),
    // The events of codes that cleared and were opened before this batch.
    ...(cleared.length === 0
      ? []
      : [
          fastify.prisma.$executeRaw(Prisma.sql`
            UPDATE "event" AS e SET "end_timestamp" = t.at
            FROM unnest(
              ${cleared.map((c) => c.vehicleId)}::uuid[],
              ${cleared.map((c) => c.code)}::text[],
              ${cleared.map((c) => c.at)}::timestamptz[]
            ) AS t(v, c, at)
            WHERE e."vehicle_id" = t.v
              AND e."type" = ${EVENT_TYPE}
              AND e."end_timestamp" IS NULL
              AND e."data" ->> 'code' = t.c
          `),
        ]),
  ]);
  return events;
}
