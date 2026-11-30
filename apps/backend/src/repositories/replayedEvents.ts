import type { Prisma } from '@prisma/client';

/** Upsert replayed facts in a batch, letting Prisma generate UUIDv7 ids for new keys. */
export async function upsertReplayedEvents(
  tx: Prisma.TransactionClient,
  rows: Prisma.EventCreateManyInput[]
): Promise<number> {
  if (!rows.length) return 0;
  const { count } = await tx.event.createMany({ data: rows, skipDuplicates: true });
  const payload = rows.map((row) => ({
    organization_id: row.organizationId,
    vehicle_id: row.vehicleId,
    type: row.type,
    timestamp: row.timestamp,
    dedupe_key: row.dedupeKey ?? '',
    end_timestamp: row.endTimestamp ?? null,
    lat: row.lat ?? null,
    lon: row.lon ?? null,
    event_type_id: row.eventTypeId ?? null,
    geofence_id: row.geofenceId ?? null,
    device_id: row.deviceId ?? null,
    value: row.value ?? null,
    data: row.data ?? {},
    eco_score: row.ecoScore == null ? null : Number(row.ecoScore),
    eco_breakdown: row.ecoBreakdown ?? null,
  }));
  // createMany supplies client-side UUID defaults; this set-based update handles
  // existing natural keys without replacing ids that notifications reference.
  await tx.$executeRaw`
    UPDATE event AS e SET end_timestamp = r.end_timestamp, lat = r.lat, lon = r.lon,
      event_type_id = r.event_type_id, geofence_id = r.geofence_id,
      device_id = r.device_id, value = r.value, data = r.data, eco_score = r.eco_score, eco_breakdown = r.eco_breakdown
    FROM jsonb_to_recordset(${JSON.stringify(payload)}::jsonb) AS r(
      organization_id uuid, vehicle_id uuid, type text, timestamp timestamptz,
      dedupe_key text, end_timestamp timestamptz, lat double precision, lon double precision,
      event_type_id uuid, geofence_id uuid, device_id uuid, value double precision,
      data jsonb, eco_score numeric, eco_breakdown jsonb
    )
    WHERE e.organization_id = r.organization_id AND e.vehicle_id = r.vehicle_id
      AND e.type = r.type AND e.timestamp = r.timestamp AND e.dedupe_key = r.dedupe_key
  `;
  return count;
}
