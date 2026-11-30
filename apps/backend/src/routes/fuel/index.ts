import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import {
  eventsExportHandler,
  eventsHandler,
  overviewExportHandler,
  overviewHandler,
  qualityHandler,
  timeseriesHandler,
} from './handlers/index.js';
import { registerFuelRecalculationRoutes } from './recalculation.js';
import {
  fuelEventsResponses,
  fuelOverviewResponses,
  fuelQualityResponses,
  fuelTimeseriesResponses,
} from './responses.js';
import {
  fuelEventsExportSchema,
  fuelEventsQuerySchema,
  fuelOverviewExportSchema,
  fuelOverviewQuerySchema,
  fuelQualityQuerySchema,
  fuelTimeseriesQuerySchema,
} from './schemas.js';

async function fuelRoutes(fastify: FastifyInstance) {
  // Every handler here scopes its queries by organisation, so the organisation
  // has to be there. The global auth hook already answers 401 without one, but
  // the routers that do this state it themselves rather than inheriting it.
  fastify.addHook('preHandler', fastify.requireTenant);

  fastify.get(
    '/v1/fuel/overview',
    {
      schema: {
        ...requestSchemas({ query: fuelOverviewQuerySchema }),
        operationId: 'getFuelOverview',
        summary: 'Get fuel analytics overview',
        description:
          'Returns fuel consumed (litres), distance (km), L/100km, fuel cost, fill and drain counts and data quality per row, grouped by vehicle, driver, group or date, plus totals for the page. Paged over vehicles (default 100 per page, max 1000); the period is at most 120 days. Limited to vehicles the caller may access.',
        tags: ['fuel'],
        response: fuelOverviewResponses.response,
      },
      config: { responseSchemas: fuelOverviewResponses.check },
    },
    (request, reply) => overviewHandler(fastify, request, reply)
  );

  fastify.get(
    '/v1/fuel/events',
    {
      schema: {
        ...requestSchemas({ query: fuelEventsQuerySchema }),
        operationId: 'listFuelEvents',
        summary: 'List fuel fill and drain events',
        description:
          'Returns detected refuel (FUEL_FILL) and fuel-loss (FUEL_DRAIN) events, with volume in litres and location, in the period. Filter by type, vehicle, group, driver, minimum volume or sudden drains only. Ordered by `sort` (timestamp, vehicle, driver, type or volume) and `dir`, newest first by default, with a total order for stable pages. Paginated (default 20, max 100); the period is at most 120 days.',
        tags: ['fuel'],
        response: fuelEventsResponses.response,
      },
      config: { responseSchemas: fuelEventsResponses.check },
    },
    (request, reply) => eventsHandler(fastify, request, reply)
  );

  fastify.get(
    '/v1/fuel/timeseries',
    {
      schema: {
        ...requestSchemas({ query: fuelTimeseriesQuerySchema }),
        operationId: 'getFuelTimeseries',
        summary: 'Get a vehicle fuel timeseries',
        description:
          'Returns fuel consumed, distance, L/100km, cost and fill/drain counts per day or week for one vehicle. Rows are empty when the vehicle has no telemetry device or the caller cannot access it. The period is at most 120 days.',
        tags: ['fuel'],
        response: fuelTimeseriesResponses.response,
      },
      config: { responseSchemas: fuelTimeseriesResponses.check },
    },
    (request, reply) => timeseriesHandler(fastify, request, reply)
  );

  fastify.get(
    '/v1/fuel/quality',
    {
      schema: {
        ...requestSchemas({ query: fuelQualityQuerySchema }),
        operationId: 'getFuelQuality',
        summary: 'Get fuel data quality per vehicle',
        description:
          'Returns a data quality label per vehicle for the period (GOOD, LIMITED or NO_DATA) with the number of fuel readings seen, so you can judge whether fuel figures are trustworthy. Not paginated; the period is at most 120 days.',
        tags: ['fuel'],
        response: fuelQualityResponses.response,
      },
      config: { responseSchemas: fuelQualityResponses.check },
    },
    (request, reply) => qualityHandler(fastify, request, reply)
  );

  fastify.get(
    '/v1/fuel/overview/export',
    {
      schema: {
        ...requestSchemas({ query: fuelOverviewExportSchema }),
        operationId: 'exportFuelOverview',
        summary: 'Export the fuel overview as a file',
        description:
          'Downloads the full fuel overview (every page of getFuelOverview) as CSV (default), XLSX or PDF. Same filters, access scoping and 120-day limit as getFuelOverview. The response is binary or text, not JSON.',
        tags: ['fuel'],
        response: { 200: { description: 'Fuel overview as CSV, XLSX or PDF' } },
      },
    },
    (request, reply) => overviewExportHandler(fastify, request, reply)
  );

  fastify.get(
    '/v1/fuel/events/export',
    {
      schema: {
        ...requestSchemas({ query: fuelEventsExportSchema }),
        operationId: 'exportFuelEvents',
        summary: 'Export fuel events as a file',
        description:
          'Downloads every fuel fill/drain event matching the filters as CSV (default), XLSX or PDF; page and limit are ignored. Same filters, access scoping, sort and 120-day limit as listFuelEvents, so the file order matches the table. The response is binary or text, not JSON.',
        tags: ['fuel'],
        response: { 200: { description: 'Fuel events as CSV, XLSX or PDF' } },
      },
    },
    (request, reply) => eventsExportHandler(fastify, request, reply)
  );

  registerFuelRecalculationRoutes(fastify);
}

export default fuelRoutes;
