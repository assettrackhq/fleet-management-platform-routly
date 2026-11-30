import type { NotificationCategory, Prisma, PrismaClient } from '@prisma/client';

/**
 * Who wants to be told about what, per category and channel. The table
 * `notification_preference (user_id, category, in_app, email)` holds only what a
 * person has chosen; a category with no row is on its default.
 */
export const NOTIFICATION_CATEGORIES = [
  'speeding',
  'harsh',
  'idle',
  'geofence',
  'trip',
  'maintenance',
  'fuel',
] as const satisfies readonly NotificationCategory[];

interface ChannelChoice {
  inApp: boolean;
  email: boolean;
}

/** Noisy categories start quiet; incidents start loud. Trips are never in the inbox unasked. */
const DEFAULT_CHANNELS: Record<NotificationCategory, ChannelChoice> = {
  speeding: { inApp: true, email: true },
  harsh: { inApp: true, email: false },
  idle: { inApp: true, email: false },
  geofence: { inApp: true, email: true },
  trip: { inApp: false, email: false },
  maintenance: { inApp: true, email: true },
  fuel: { inApp: true, email: true },
};

export type ChannelPreferences = Record<NotificationCategory, ChannelChoice>;

type Row = { category: NotificationCategory; inApp: boolean; email: boolean };

/** Every category's choice for one person: their rows over the defaults. */
export function channelsOf(rows: Row[] | undefined): ChannelPreferences {
  const channels = Object.fromEntries(
    NOTIFICATION_CATEGORIES.map((category) => [category, { ...DEFAULT_CHANNELS[category] }])
  ) as ChannelPreferences;
  for (const row of rows ?? []) channels[row.category] = { inApp: row.inApp, email: row.email };
  return channels;
}

/** Changes to a person's choices: a channel that is not named keeps its value. */
export type ChannelChanges = Partial<Record<NotificationCategory, Partial<ChannelChoice>>>;

export async function loadChannels(
  prisma: Pick<PrismaClient, 'notificationPreference'>,
  userId: string
): Promise<ChannelPreferences> {
  return channelsOf(await prisma.notificationPreference.findMany({ where: { userId } }));
}

/** Writes each changed category as one row, over what the person has now (or the default). */
export async function saveChannels(
  tx: Pick<Prisma.TransactionClient, 'notificationPreference'>,
  user: { id: string; organizationId: string },
  changes: ChannelChanges
): Promise<void> {
  const categories = NOTIFICATION_CATEGORIES.filter((category) => changes[category]);
  if (categories.length === 0) return;
  const current = channelsOf(
    await tx.notificationPreference.findMany({
      where: { userId: user.id, category: { in: categories } },
    })
  );
  // The rows are only their key and two flags, so replacing them is the upsert.
  await tx.notificationPreference.deleteMany({
    where: { userId: user.id, category: { in: categories } },
  });
  await tx.notificationPreference.createMany({
    data: categories.map((category) => ({
      ...current[category],
      ...changes[category],
      userId: user.id,
      organizationId: user.organizationId,
      category,
    })),
  });
}
