import type { FastifyInstance } from 'fastify';
import { createLogger } from './factory.js';
import { redactObject } from './redact.js';

export enum BusinessEvent {
  TRIP_STARTED = 'trip.started',
  TRIP_COMPLETED = 'trip.completed',
  GEOFENCE_ENTERED = 'geofence.entered',
  GEOFENCE_EXITED = 'geofence.exited',
  SPEEDING_DETECTED = 'event.speeding',
  HARSH_BRAKING = 'event.harsh_braking',
  FUEL_THEFT = 'event.fuel_theft',
  FUEL_REFILL = 'event.fuel_refill',
  REPORT_GENERATED = 'report.generated',
  NOTIFICATION_SENT = 'notification.sent',
  NOTIFICATION_FAILED = 'notification.failed',
}

export interface BusinessLog {
  event: BusinessEvent;
  organizationId: string;
  vehicleId?: string;
  driverId?: string;
  data: Record<string, unknown>;
  metrics?: {
    duration?: number;
    distance?: number;
    fuelConsumed?: number;
    speed?: number;
  };
  [key: string]: unknown;
}

export function businessLog(fastify: FastifyInstance, log: BusinessLog): void {
  const logger = createLogger(fastify.log);
  logger.info('Business event', {
    category: 'business',
    business: redactObject(log),
  });
}
