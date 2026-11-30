import type { ClickHouseClient } from '@clickhouse/client';
import type { DeviceActivity, DeviceActivityFilter } from 'fleet-telematics-store';

interface ActivityRow {
  ident: string;
  messages: string;
  lastSeen: string;
  maxSpeed: number;
}

/**
 * Read from `telemetry_hourly`, so the look-back opens at the start of an hour
 * and a ninety-day-old raw point does not have to exist for it to count.
 */
export async function getDeviceActivity(
  client: ClickHouseClient,
  days: number,
  { idents, excluding }: DeviceActivityFilter = {}
): Promise<DeviceActivity[]> {
  const result = await client.query({
    query: `
      SELECT ident,
             sum(points) AS messages,
             max(last_timestamp) AS lastSeen,
             max(max_speed) AS maxSpeed
      FROM telemetry_hourly
      WHERE hour >= toStartOfHour(now() - INTERVAL {days:UInt16} DAY) AND ident != ''
        ${idents ? 'AND ident IN {idents:Array(String)}' : ''}
        ${excluding?.length ? 'AND ident NOT IN {excluding:Array(String)}' : ''}
      GROUP BY ident
      ORDER BY messages DESC`,
    query_params: {
      days,
      ...(idents ? { idents } : {}),
      ...(excluding?.length ? { excluding } : {}),
    },
    format: 'JSONEachRow',
  });

  const rows = (await result.json()) as ActivityRow[];
  return rows.map((row) => ({
    ident: row.ident,
    messages: Number(row.messages),
    lastSeen: row.lastSeen,
    maxSpeed: Number(row.maxSpeed),
  }));
}
