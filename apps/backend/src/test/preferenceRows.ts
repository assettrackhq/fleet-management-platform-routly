import type { NotificationCategory } from '@prisma/client';

/**
 * `notification_preference` rows for a test user, written the way the tests
 * think of them: `{ notifyInAppFuel: false }` is one row for `fuel` with the
 * in-app channel off and the email channel on its default.
 */
export function preferenceRows(flags: Record<string, boolean> | null | undefined) {
  const byCategory = new Map<string, { inApp?: boolean; email?: boolean }>();
  for (const [key, value] of Object.entries(flags ?? {})) {
    const match = /^notify(InApp|Email)(.+)$/.exec(key);
    if (!match) continue;
    const category = match[2].toLowerCase();
    byCategory.set(category, {
      ...byCategory.get(category),
      [match[1] === 'InApp' ? 'inApp' : 'email']: value,
    });
  }
  const defaults = { inApp: true, email: false };
  return [...byCategory].map(([category, choice]) => ({
    category: category as NotificationCategory,
    ...defaults,
    ...choice,
  }));
}
