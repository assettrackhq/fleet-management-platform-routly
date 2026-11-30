import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import {
  readSetting,
  SETTINGS_CACHE_TTL_SECONDS,
  settingCacheKey,
  writeSetting,
} from './settingsStore.js';

/**
 * Which modules a fleet has switched on.
 *
 * Navigation already hides entries a role may not see; this is the other axis —
 * a fleet that does not use geofences should not be told about them. Absent
 * means on, so adding a module later does not require every organisation to
 * opt in before they can see it.
 */
export const TOGGLEABLE_MODULES = [
  'alerts',
  'reports',
  'kpi',
  'geofences',
  'drivers',
  'fuel',
  'ecoDriving',
  'maintenance',
] as const;

type ToggleableModule = (typeof TOGGLEABLE_MODULES)[number];
export type ModuleToggles = Partial<Record<ToggleableModule, boolean>>;

const MODULES_SETTING_KEY = 'modules:enabled';

export async function getModuleToggles(
  fastify: FastifyInstance,
  organizationId?: string
): Promise<ModuleToggles> {
  const cacheKey = settingCacheKey(MODULES_SETTING_KEY, organizationId);
  const cached = await fastify.cache.get<ModuleToggles>(cacheKey);
  if (cached) return cached;

  const resolved = parseModuleToggles(
    await readSetting(fastify.prisma, MODULES_SETTING_KEY, organizationId)
  );
  await fastify.cache.set(cacheKey, resolved, SETTINGS_CACHE_TTL_SECONDS);
  return resolved;
}

export async function setModuleToggles(
  fastify: FastifyInstance,
  toggles: ModuleToggles,
  organizationId?: string
): Promise<ModuleToggles> {
  const normalized = parseModuleToggles(toggles);

  await writeSetting(
    fastify.prisma,
    MODULES_SETTING_KEY,
    normalized as unknown as Prisma.InputJsonValue,
    organizationId
  );

  await fastify.cache.set(
    settingCacheKey(MODULES_SETTING_KEY, organizationId),
    normalized,
    SETTINGS_CACHE_TTL_SECONDS
  );
  return normalized;
}

/** Only known modules survive, so a stale key cannot hide a module forever. */
function parseModuleToggles(value: unknown): ModuleToggles {
  if (!value || typeof value !== 'object') return {};
  const source = value as Record<string, unknown>;
  const result: ModuleToggles = {};
  for (const module of TOGGLEABLE_MODULES) {
    if (typeof source[module] === 'boolean') result[module] = source[module] as boolean;
  }
  return result;
}
