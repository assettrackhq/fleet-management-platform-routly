import type { Prisma, Severity } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { vehicleFacts } from '../ingest/batchContext.js';
import { remembered } from '../ingest/configCache.js';
import { describeEvent } from './describe.js';
import { ACTION_TARGETS, withTargets } from './eventActions.js';
import {
  type ActionWithType,
  actionMatches,
  dedupeKeyFor,
  dedupeUntilFor,
  type GeofenceShape,
  type MatchableEvent,
} from './matching.js';
import { renderMessage } from './messageTemplate.js';
import { recordDeliveries } from './recordDeliveries.js';

export interface PipelineResult {
  /** Alerts written. Excludes those suppressed by the dedupe window. */
  raised: number;
  /** Matches that a rule wanted but an existing alert already covered. */
  suppressed: number;
}

/**
 * Turns events into alerts, and alerts into deliveries.
 *
 * The engine has always evaluated telemetry against event types and written
 * `Notification` rows for a hardcoded handful of them. Which events were worth
 * telling someone about was a constant in the source; who was told was decided
 * entirely by per-user preferences; and whether the telling worked was recorded
 * for outbound webhooks only. An alert that fired and reached nobody looked
 * exactly like an alert that never fired.
 *
 * This sits after persistence, reads the fleet's own rules, and records what it
 * attempted. It does not replace the notification path: `NotificationService`
 * still writes the per-user inbox rows the bell reads, on its own preference
 * rules. An alert is the incident, shared by the fleet; a notification is one
 * person's copy of it. Keeping both means a dispatcher can acknowledge an
 * incident without silencing everybody's bell.
 */
export class AlertPipeline {
  constructor(private readonly fastify: FastifyInstance) {}

  async process(events: MatchableEvent[]): Promise<PipelineResult> {
    if (events.length === 0) return { raised: 0, suppressed: 0 };

    const vehicleById = await vehicleFacts(
      this.fastify.prisma,
      events.map((e) => e.vehicleId)
    );
    if (vehicleById.size === 0) return { raised: 0, suppressed: 0 };
    const organizationIds = [...new Set([...vehicleById.values()].map((v) => v.organizationId))];

    const stored = (
      await Promise.all(
        organizationIds.map((organizationId) =>
          remembered(this.fastify.cache, 'event-actions', organizationId, () =>
            this.fastify.prisma.eventAction.findMany({
              where: { organizationId, isEnabled: true },
              include: { EventType: { select: { slug: true } }, ...ACTION_TARGETS },
            })
          )
        )
      )
    ).flat();
    const rules = stored.map(withTargets);
    if (rules.length === 0) return { raised: 0, suppressed: 0 };

    const rulesByOrg = new Map<string, ActionWithType[]>();
    for (const rule of rules) {
      rulesByOrg.set(rule.organizationId, [...(rulesByOrg.get(rule.organizationId) ?? []), rule]);
    }

    // Only loaded when some rule is actually scoped to a zone — most fleets
    // have none, and this is the hot ingestion path.
    const geofences = rules.some((rule) => rule.geofenceIds.length > 0)
      ? await this.loadGeofences(rules)
      : [];

    const rows: Prisma.AlertCreateManyInput[] = [];
    const channelsByKey = new Map<string, ActionWithType>();

    for (const event of events) {
      const vehicle = vehicleById.get(event.vehicleId);
      if (!vehicle) continue;

      for (const rule of rulesByOrg.get(vehicle.organizationId) ?? []) {
        if (!actionMatches(rule, event, { groupId: vehicle.groupId, geofences })) continue;

        const dedupeKey = dedupeKeyFor(rule, event);
        // Two events in one batch can land in the same bucket; `createMany`
        // rejects a batch with duplicate keys rather than skipping them.
        if (channelsByKey.has(dedupeKey)) continue;
        channelsByKey.set(dedupeKey, rule);

        const unit = vehicle.name || vehicle.plateNumber || 'Vehicle';
        const described = describeEvent(event, unit);
        rows.push({
          organizationId: vehicle.organizationId,
          actionId: rule.id,
          vehicleId: event.vehicleId,
          ...(event.source === 'activity'
            ? { activityId: event.id }
            : { eventId: event.id, eventOccurredAt: event.timestamp }),
          type: event.type,
          severity: (rule.severity ?? 'LOW') as Severity,
          title: described.title,
          message: rule.messageTemplate
            ? renderMessage(rule.messageTemplate, event, unit, described.title)
            : described.message,
          data: (event.data ?? {}) as Prisma.InputJsonValue,
          dedupeKey,
          dedupeUntil: dedupeUntilFor(rule, event),
          timestamp: event.timestamp,
        });
      }
    }

    if (rows.length === 0) return { raised: 0, suppressed: 0 };

    // `skipDuplicates` IS the dedupe window: the key carries the bucket, and the
    // unique index makes two workers racing on the same incident harmless.
    const { count } = await this.fastify.prisma.alert.createMany({
      data: rows,
      skipDuplicates: true,
    });

    if (count > 0) await recordDeliveries(this.fastify, rows, channelsByKey);

    return { raised: count, suppressed: rows.length - count };
  }

  private async loadGeofences(rules: ActionWithType[]): Promise<GeofenceShape[]> {
    const ids = [...new Set(rules.flatMap((rule) => rule.geofenceIds))];
    if (ids.length === 0) return [];

    const rows = await this.fastify.prisma.geofence.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        type: true,
        geometry: true,
        centerLat: true,
        centerLon: true,
        radius: true,
      },
    });
    return rows as GeofenceShape[];
  }
}
