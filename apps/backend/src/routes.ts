import type { FastifyInstance } from 'fastify';
import activityRoutes from './routes/activities/index.js';
import adminApiKeyRoutes from './routes/admin/api-keys/index.js';
import adminAuditRoutes from './routes/admin/audit.js';
import adminBrandingRoutes from './routes/admin/branding/index.js';
import adminEventTypesRoutes from './routes/admin/event-types/index.js';
import adminFleetHealthRoutes from './routes/admin/fleetHealth/index.js';
import adminGrantsRoutes from './routes/admin/grants/index.js';
import adminIntervalRoutes from './routes/admin/intervals.js';
import adminOrganizationsRoutes from './routes/admin/organizations/index.js';
import adminPartnersRoutes from './routes/admin/partners/index.js';
import adminRetentionRoutes from './routes/admin/retention.js';
import adminSensorMappingRoutes from './routes/admin/sensor-mappings/index.js';
import adminSensorTypesRoutes from './routes/admin/sensor-types.js';
import adminSettingsRoutes from './routes/admin/settings/index.js';
import adminUsersRoutes from './routes/admin/users/index.js';
import adminVehiclesRoutes from './routes/admin/vehicles.js';
import adminWebhookRoutes from './routes/admin/webhooks/index.js';
import alertRoutes from './routes/alerts/index.js';
import analysisProfileRoutes from './routes/analysis-profiles/index.js';
import drivingRoutes from './routes/analytics/driving/index.js';
import ecodrivingRoutes from './routes/analytics/ecodriving.js';
import authProviderRoutes from './routes/auth/providers.js';
import customFieldRoutes from './routes/customFields/index.js';
import deviceRoutes from './routes/devices/index.js';
import deviceTokenRoutes from './routes/deviceTokens/index.js';
import driverRoutes from './routes/drivers/index.js';
import eventRoutes from './routes/events/index.js';
import fleetRoutes from './routes/fleet/index.js';
import fuelRoutes from './routes/fuel/index.js';
import geofenceRoutes from './routes/geofences/index.js';
import groupRoutes from './routes/groups/index.js';
import jobRoutes from './routes/jobs/index.js';
import kpiCardRoutes from './routes/kpi-cards/index.js';
import maintenanceRoutes from './routes/maintenance/index.js';
import notificationRoutes from './routes/notifications/index.js';
import recordRoutes from './routes/records/index.js';
import reportRoutes from './routes/reports/index.js';
import trackerPresetRoutes from './routes/trackerPresets/index.js';
import trackerPreviewRoutes from './routes/trackerPresets/preview.js';
import tripRoutes from './routes/trips/index.js';
import userRoutes from './routes/users/index.js';
import vehicleAccumulatorRoutes from './routes/vehicles/accumulators.js';
import vehicleCommandRoutes from './routes/vehicles/commands.js';
import commandTemplateRoutes from './routes/vehicles/commandTemplates.js';
import vehicleRoutes from './routes/vehicles/index.js';
import webhookRoutes from './routes/webhook/index.js';

export async function registerAppRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.get(
    '/v1',
    {
      schema: {
        operationId: 'getApiIndex',
        summary: 'Get API name and version',
        description:
          'Returns the API name, version and the path of the interactive docs. Use it as a cheap authenticated connectivity check. Any authenticated role; no side effects.',
        tags: ['monitoring'],
        response: {
          200: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'API name.' },
              version: { type: 'string', description: 'API version.' },
              docs: { type: 'string', description: 'Path of the interactive API docs.' },
            },
          },
        },
      },
    },
    async () => {
      return {
        name: 'Routly API',
        version: '0.1.0',
        docs: '/docs',
      };
    }
  );

  await fastify.register(authProviderRoutes);
  await fastify.register(webhookRoutes);
  await fastify.register(vehicleRoutes);
  await fastify.register(vehicleAccumulatorRoutes);
  await fastify.register(vehicleCommandRoutes);
  await fastify.register(commandTemplateRoutes);
  await fastify.register(fleetRoutes);
  await fastify.register(groupRoutes);
  await fastify.register(customFieldRoutes);
  await fastify.register(driverRoutes);
  await fastify.register(deviceRoutes);
  await fastify.register(trackerPresetRoutes);
  await fastify.register(trackerPreviewRoutes);
  await fastify.register(eventRoutes);
  await fastify.register(reportRoutes);
  await fastify.register(jobRoutes);
  await fastify.register(tripRoutes);
  await fastify.register(geofenceRoutes);
  await fastify.register(analysisProfileRoutes);
  await fastify.register(alertRoutes);
  await fastify.register(maintenanceRoutes);
  await fastify.register(kpiCardRoutes);
  await fastify.register(activityRoutes);
  await fastify.register(deviceTokenRoutes);
  await fastify.register(notificationRoutes);
  await fastify.register(recordRoutes);
  await fastify.register(userRoutes);
  await fastify.register(fuelRoutes);
  await fastify.register(ecodrivingRoutes);
  await fastify.register(drivingRoutes);
  await fastify.register(adminEventTypesRoutes);
  await fastify.register(adminSettingsRoutes);
  await fastify.register(adminBrandingRoutes);
  await fastify.register(adminOrganizationsRoutes);
  await fastify.register(adminPartnersRoutes);
  await fastify.register(adminVehiclesRoutes);
  await fastify.register(adminUsersRoutes);
  await fastify.register(adminAuditRoutes);
  await fastify.register(adminFleetHealthRoutes);
  await fastify.register(adminRetentionRoutes);
  await fastify.register(adminIntervalRoutes);
  await fastify.register(adminSensorMappingRoutes);
  await fastify.register(adminSensorTypesRoutes);
  await fastify.register(adminGrantsRoutes);
  await fastify.register(adminWebhookRoutes);
  await fastify.register(adminApiKeyRoutes);
}
