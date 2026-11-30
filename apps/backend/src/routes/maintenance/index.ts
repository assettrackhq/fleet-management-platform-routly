import type { FastifyInstance } from 'fastify';
import maintenanceAttachmentRoutes from './attachments.js';
import maintenanceCompleteRoutes from './complete.js';
import maintenanceCostsRoutes from './costs.js';
import maintenanceExportRoutes from './export.js';
import maintenanceBulkPlanRoutes from './plans.bulk.js';
import maintenancePlanRoutes from './plans.js';
import maintenanceRecordEditRoutes from './records.edit.js';
import maintenanceRecordRoutes from './records.js';
import maintenanceRecordReadRoutes from './records.read.js';
import maintenanceSummaryRoutes from './summary.js';
import maintenanceTemplateApplyRoutes from './templates.apply.js';
import maintenanceTemplateRoutes from './templates.js';

/**
 * Service reminders and the history behind them.
 *
 * Organisation-scoped throughout. Reading is open to the whole fleet — a driver
 * should be able to see that the van is overdue. Records may be written by
 * anyone who can see the vehicle (a USER only their own); plans stay
 * managerial, the same authority as editing the vehicle itself.
 */
export default async function maintenanceRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);
  await fastify.register(maintenancePlanRoutes);
  await fastify.register(maintenanceBulkPlanRoutes);
  await fastify.register(maintenanceCompleteRoutes);
  await fastify.register(maintenanceRecordRoutes);
  await fastify.register(maintenanceRecordReadRoutes);
  await fastify.register(maintenanceRecordEditRoutes);
  await fastify.register(maintenanceAttachmentRoutes);
  await fastify.register(maintenanceExportRoutes);
  await fastify.register(maintenanceCostsRoutes);
  await fastify.register(maintenanceTemplateRoutes);
  await fastify.register(maintenanceTemplateApplyRoutes);
  await fastify.register(maintenanceSummaryRoutes);
}
