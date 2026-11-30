/**
 * The time zone a Driving Score day is counted in.
 *
 * A day should be the organisation's, but organisations never had a zone. The
 * requesting user's own preference is the closest configured notion — for a
 * scheduled report, the preference of whoever saved it — and UTC when unknown
 * (including test bypasses with no user attached). A per-organisation default
 * is a schema addition, not a query tweak, when the product wants one.
 */

import type { PrismaClient } from '@prisma/client';

/**
 * The zone if this runtime knows it, UTC otherwise.
 *
 * The preference is free text saved by a settings form, and an unknown zone
 * throws a RangeError from every `Intl.DateTimeFormat` built with it — a 500
 * on every driving request that user makes, for a typo in a setting.
 */
function safeTimeZone(zone: string | null | undefined): string {
  if (!zone) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone;
  } catch {
    return 'UTC';
  }
}

export async function resolveUserTimeZone(
  prisma: PrismaClient,
  userId: string | null | undefined
): Promise<string> {
  if (!userId) return 'UTC';
  const prefs = await prisma.userPreferences.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  return safeTimeZone(prefs?.timezone);
}

/**
 * The zone and language a report is written in: the requester's preferences,
 * or for a scheduled run its owner's. A day in the file is the screen's day,
 * and the PDF speaks the language the screen does.
 */
export async function resolveReportLocale(
  prisma: PrismaClient,
  userId: string | null | undefined
): Promise<{ timeZone: string; language: string }> {
  if (!userId) return { timeZone: 'UTC', language: 'en' };
  const prefs = await prisma.userPreferences.findUnique({
    where: { userId },
    select: { timezone: true, language: true },
  });
  return { timeZone: safeTimeZone(prefs?.timezone), language: prefs?.language ?? 'en' };
}
