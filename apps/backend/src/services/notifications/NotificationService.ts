import type { NotificationCategory, Prisma, PrismaClient } from '@prisma/client';
import type { CacheHelper } from '../../plugins/redis/types.js';
import { getMessage, getTitle } from '../alerts/describe.js';
import { vehicleFacts } from '../ingest/batchContext.js';
import { remembered } from '../ingest/configCache.js';
import type { Recipient } from './email/NotificationMailer.js';
import { EVENT_CATEGORY_MAP, getSeverity } from './eventCategories.js';
import { channelsOf } from './preferences.js';

export interface EventForNotification {
  id: string;
  vehicleId: string;
  type: string;
  timestamp: Date;
  data?: Record<string, unknown>;
}

export interface NotificationServiceOptions {
  prisma: PrismaClient;
  /** Where an organisation's recipients are remembered between batches. */
  cache?: CacheHelper;
}

export interface NotificationOutcome {
  /** In-app notifications written. */
  created: number;
  /** Who to email, already grouped by recipient and category. */
  mail: Recipient[];
}

export class NotificationService {
  private prisma: PrismaClient;
  private cache?: CacheHelper;

  constructor(options: NotificationServiceOptions) {
    this.prisma = options.prisma;
    this.cache = options.cache;
  }

  /**
   * Generate notifications for a batch of events.
   *
   * Returns both what was written and who should additionally be emailed. The
   * caller dispatches the mail, so a slow mail server cannot hold up the
   * telemetry path that got us here.
   */
  async generateNotificationsForEvents(
    events: EventForNotification[]
  ): Promise<NotificationOutcome> {
    if (events.length === 0) return { created: 0, mail: [] };

    // Get unique vehicle IDs
    const vehicleIds = [...new Set(events.map((e) => e.vehicleId))];

    // Fetch vehicles with organization info
    const vehicleMap = await vehicleFacts(this.prisma, vehicleIds);

    // Get unique organization IDs
    const orgIds = [...new Set([...vehicleMap.values()].map((v) => v.organizationId))];

    // Fetch users with preferences for these organizations
    const users = (
      await Promise.all(
        orgIds.map((organizationId) =>
          remembered(this.cache, 'notify-users', organizationId, () =>
            this.prisma.user.findMany({
              where: { organizationId },
              include: { notificationPreferences: true },
            })
          )
        )
      )
    ).flat();

    // Group users by organization
    const usersByOrg = new Map<string, typeof users>();
    for (const user of users) {
      const orgUsers = usersByOrg.get(user.organizationId) || [];
      orgUsers.push(user);
      usersByOrg.set(user.organizationId, orgUsers);
    }

    // Generate notifications
    const notifications: Prisma.NotificationCreateManyInput[] = [];
    // Grouped by recipient and category so a burst becomes one email, not many.
    const mailByKey = new Map<string, Recipient>();

    for (const event of events) {
      const vehicle = vehicleMap.get(event.vehicleId);
      if (!vehicle) continue;

      const category = EVENT_CATEGORY_MAP[event.type];
      if (!category) continue; // Unknown event type

      const orgUsers = usersByOrg.get(vehicle.organizationId) || [];
      const eventData = (event.data || {}) as Record<string, unknown>;
      const vehicleName = vehicle.name || vehicle.plateNumber || 'Vehicle';

      for (const user of orgUsers) {
        // A category the person never chose for is on its default.
        const channel = channelsOf(user.notificationPreferences)[category as NotificationCategory];
        const shouldNotifyInApp = channel.inApp;
        const title = getTitle(event.type, vehicleName);
        const message = getMessage(event.type, eventData);
        const severity = getSeverity(event.type, eventData);

        if (shouldNotifyInApp) {
          notifications.push({
            organizationId: vehicle.organizationId,
            userId: user.id,
            type: event.type,
            title,
            message,
            severity,
            vehicleId: event.vehicleId,
            eventId: event.id,
            eventOccurredAt: event.timestamp,
            data: eventData as Prisma.InputJsonValue,
          });
        }

        // Email defaults off for the noisy categories, so an absent row sends
        // no mail for them rather than a surprise inbox.
        if (user.email && channel.email) {
          const key = `${user.email}:${category}`;
          const recipient = mailByKey.get(key) ?? {
            email: user.email,
            category,
            notifications: [],
          };
          recipient.notifications.push({
            type: event.type,
            title,
            message,
            severity,
            vehicleId: event.vehicleId,
            vehicleName,
            timestamp: event.timestamp,
          });
          mailByKey.set(key, recipient);
        }
      }
    }

    if (notifications.length > 0) {
      await this.prisma.notification.createMany({
        data: notifications,
        skipDuplicates: true,
      });
    }

    return { created: notifications.length, mail: [...mailByKey.values()] };
  }
}
