import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { getBrandingSettings } from '../../../services/branding.js';
import { queryFuelEvents } from '../../../services/fuel/index.js';
import type { FuelOverviewRow } from '../../../services/fuel/types.js';
import { exportSimplePdf } from '../../../services/pdf/table.js';
import { parseQuery } from '../../events/helpers.js';
import { buildCsv, buildExcel } from '../export.js';
import { fuelEventsExportSchema, fuelOverviewExportSchema } from '../schemas.js';

const OVERVIEW_COLUMNS = [
  { key: 'groupLabel', label: 'Group' },
  { key: 'fuelConsumed', label: 'Fuel Consumed (L)' },
  { key: 'distance', label: 'Distance (km)' },
  { key: 'lPer100Km', label: 'L/100km' },
  { key: 'avgFuelLevel', label: 'Avg Fuel (L)' },
  { key: 'fuelCost', label: 'Fuel Cost' },
  { key: 'fillCount', label: 'Fills' },
  { key: 'drainCount', label: 'Drains' },
  { key: 'suddenDrainCount', label: 'Sudden Drains' },
  { key: 'quality', label: 'Quality' },
];

const EVENTS_COLUMNS = [
  { key: 'timestamp', label: 'Time' },
  { key: 'vehicleName', label: 'Vehicle' },
  { key: 'driverName', label: 'Driver' },
  { key: 'type', label: 'Type' },
  { key: 'volume', label: 'Volume (L)' },
  { key: 'lat', label: 'Lat' },
  { key: 'lon', label: 'Lon' },
];

export async function overviewExportHandler(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const query = parseQuery(fuelOverviewExportSchema, request.query);
  const { format } = query;
  const baseParams = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (key === 'format' || value === undefined) return;
    baseParams.set(key, String(value));
  });

  // F013: overview is paginated, so page through it to export the full set.
  const rows: FuelOverviewRow[] = [];
  let page = 1;
  for (;;) {
    const params = new URLSearchParams(baseParams);
    params.set('page', String(page));
    params.set('limit', '1000');
    const url = `/v1/fuel/overview?${params.toString()}`;
    const data = await fastify.inject({ method: 'GET', url, headers: request.headers });
    const payload = data.json() as {
      rows: FuelOverviewRow[];
      pagination?: { totalPages: number };
    };
    rows.push(...payload.rows);
    const totalPages = payload.pagination?.totalPages ?? 1;
    if (page >= totalPages || payload.rows.length === 0) break;
    page += 1;
  }

  if (format === 'xlsx') {
    const buffer = await buildExcel(
      'Fuel Overview',
      rows as unknown as Array<Record<string, unknown>>,
      OVERVIEW_COLUMNS
    );
    reply.header(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    reply.header('Content-Disposition', 'attachment; filename="fuel-overview.xlsx"');
    return reply.send(buffer);
  }

  if (format === 'pdf') {
    const organizationId = requireOrganizationId(request);
    const branding = await getBrandingSettings(fastify, organizationId);
    const buffer = await exportSimplePdf({
      title: 'Fuel Overview',
      columns: OVERVIEW_COLUMNS,
      rows: rows as unknown as Array<Record<string, unknown>>,
      branding,
    });
    reply.header('Content-Type', 'application/pdf');
    reply.header('Content-Disposition', 'attachment; filename="fuel-overview.pdf"');
    return reply.send(buffer);
  }

  const csv = buildCsv(rows as unknown as Array<Record<string, unknown>>, OVERVIEW_COLUMNS);
  reply.header('Content-Type', 'text/csv; charset=utf-8');
  reply.header('Content-Disposition', 'attachment; filename="fuel-overview.csv"');
  return reply.send(csv);
}

export async function eventsExportHandler(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const query = parseQuery(fuelEventsExportSchema, request.query);
  const { format, ...filters } = query;
  const organizationId = requireOrganizationId(request);

  // RBAC: scope to the accessible vehicle set; reject a non-accessible explicit
  // vehicleId by exporting nothing.
  const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  if (filters.vehicleId && accessibleIds !== null && !accessibleIds.includes(filters.vehicleId)) {
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', 'attachment; filename="fuel-events.csv"');
    return reply.send(buildCsv([], EVENTS_COLUMNS));
  }

  const rows = await queryFuelEvents(fastify.prisma, {
    from: new Date(filters.from),
    to: new Date(filters.to),
    type: filters.type,
    vehicleId: filters.vehicleId,
    vehicleIds: accessibleIds ?? undefined,
    groupId: filters.groupId,
    driverId: filters.driverId,
    organizationId,
    minVolume: filters.minVolume,
    suddenOnly: filters.suddenOnly,
    sort: filters.sort,
    dir: filters.dir,
  });

  const exportRows = rows.map((row) => ({
    id: row.id,
    timestamp: row.timestamp instanceof Date ? row.timestamp.toISOString() : row.timestamp,
    vehicleName: row.vehicleName,
    driverName: row.driverName ?? '',
    type: row.type,
    volume: row.volume ?? '',
    lat: row.lat ?? '',
    lon: row.lon ?? '',
  }));

  if (format === 'xlsx') {
    const buffer = await buildExcel('Fuel Events', exportRows, EVENTS_COLUMNS);
    reply.header(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    reply.header('Content-Disposition', 'attachment; filename="fuel-events.xlsx"');
    return reply.send(buffer);
  }

  if (format === 'pdf') {
    const branding = await getBrandingSettings(fastify, organizationId);
    const buffer = await exportSimplePdf({
      title: 'Fuel Events',
      columns: EVENTS_COLUMNS,
      rows: exportRows,
      branding,
    });
    reply.header('Content-Type', 'application/pdf');
    reply.header('Content-Disposition', 'attachment; filename="fuel-events.pdf"');
    return reply.send(buffer);
  }

  const csv = buildCsv(exportRows, EVENTS_COLUMNS);
  reply.header('Content-Type', 'text/csv; charset=utf-8');
  reply.header('Content-Disposition', 'attachment; filename="fuel-events.csv"');
  return reply.send(csv);
}
