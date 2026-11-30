import type { Prisma, PrismaClient } from '@prisma/client';

export const SETTINGS_CACHE_TTL_SECONDS = 60;

/**
 * One place that knows where a setting lives: an organisation's in
 * `org_setting (organization_id, key)`, a deployment-wide one in
 * `system_setting (key)`. A key is the setting's name; the organisation is a
 * column, not part of the key.
 */
type Db = Pick<PrismaClient, 'orgSetting' | 'systemSetting'>;

export async function readSetting(
  db: Db,
  key: string,
  organizationId?: string
): Promise<Prisma.JsonValue | null> {
  const row = organizationId
    ? await db.orgSetting.findUnique({
        where: { organizationId_key: { organizationId, key } },
        select: { value: true },
      })
    : await db.systemSetting.findUnique({ where: { key }, select: { value: true } });
  return row?.value ?? null;
}

export async function writeSetting(
  db: Db,
  key: string,
  value: Prisma.InputJsonValue,
  organizationId?: string
): Promise<void> {
  if (organizationId) {
    await db.orgSetting.upsert({
      where: { organizationId_key: { organizationId, key } },
      update: { value },
      create: { organizationId, key, value },
    });
    return;
  }
  await db.systemSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

/** The cache key for a setting, scoped the way the setting is. */
export function settingCacheKey(key: string, organizationId?: string): string {
  return `settings:${organizationId ?? 'system'}:${key}`;
}
