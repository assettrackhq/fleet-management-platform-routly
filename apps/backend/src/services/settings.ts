import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { config } from '../config/env.js';
import {
  readSetting,
  SETTINGS_CACHE_TTL_SECONDS,
  settingCacheKey,
  writeSetting,
} from './settingsStore.js';

export const DEFAULT_OFFLINE_THRESHOLD_MINUTES = 10;
export const OFFLINE_THRESHOLD_MINUTES_MIN = 1;
export const OFFLINE_THRESHOLD_MINUTES_MAX = 1440;
const OFFLINE_THRESHOLD_SETTING_KEY = 'status:offlineThresholdMinutes';
const FUEL_PRICING_SETTING_KEY = 'fuel:pricing';
const DEFAULT_FUEL_CURRENCY = 'USD';

export const OFFLINE_THRESHOLD_KEY = OFFLINE_THRESHOLD_SETTING_KEY;

export function resolveDefaultOfflineThresholdMinutes(): number {
  return config.OFFLINE_THRESHOLD_MINUTES;
}

export function parseOfflineThresholdMinutes(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return clampOfflineThreshold(value);
  }
  if (value && typeof value === 'object') {
    const candidate = (value as { offlineThresholdMinutes?: unknown }).offlineThresholdMinutes;
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return clampOfflineThreshold(candidate);
    }
  }
  return clampOfflineThreshold(fallback);
}

export async function getOfflineThresholdMinutes(
  fastify: FastifyInstance,
  organizationId?: string
): Promise<number> {
  const cacheKey = settingCacheKey(OFFLINE_THRESHOLD_SETTING_KEY, organizationId);
  const cached = await fastify.cache.get<number>(cacheKey);
  if (cached !== undefined && cached !== null) {
    return cached;
  }

  const stored = await readSetting(fastify.prisma, OFFLINE_THRESHOLD_SETTING_KEY, organizationId);

  const fallback = resolveDefaultOfflineThresholdMinutes();
  const minutes = parseOfflineThresholdMinutes(stored, fallback);

  await fastify.cache.set(cacheKey, minutes, SETTINGS_CACHE_TTL_SECONDS);
  return minutes;
}

export async function setOfflineThresholdMinutes(
  fastify: FastifyInstance,
  minutes: number,
  organizationId?: string
): Promise<number> {
  const normalized = clampOfflineThreshold(minutes);
  const cacheKey = settingCacheKey(OFFLINE_THRESHOLD_SETTING_KEY, organizationId);

  await writeSetting(
    fastify.prisma,
    OFFLINE_THRESHOLD_SETTING_KEY,
    { offlineThresholdMinutes: normalized },
    organizationId
  );

  await fastify.cache.set(cacheKey, normalized, SETTINGS_CACHE_TTL_SECONDS);
  return normalized;
}

function clampOfflineThreshold(value: number): number {
  const rounded = Math.round(value);
  return Math.min(OFFLINE_THRESHOLD_MINUTES_MAX, Math.max(OFFLINE_THRESHOLD_MINUTES_MIN, rounded));
}

export interface FuelPricingSettings {
  pricePerLiter: number;
  currency: string;
}

export function resolveDefaultFuelPricing(): FuelPricingSettings {
  return { pricePerLiter: config.FUEL_PRICE_PER_LITER, currency: config.FUEL_CURRENCY };
}

function parseFuelPricingSettings(
  value: unknown,
  fallback: FuelPricingSettings
): FuelPricingSettings {
  if (value && typeof value === 'object') {
    const record = value as Partial<FuelPricingSettings>;
    const price =
      typeof record.pricePerLiter === 'number' && Number.isFinite(record.pricePerLiter)
        ? Math.max(0, record.pricePerLiter)
        : fallback.pricePerLiter;
    const currency =
      typeof record.currency === 'string' && record.currency.trim()
        ? record.currency.trim().toUpperCase()
        : fallback.currency;
    return { pricePerLiter: price, currency };
  }
  return fallback;
}

export async function getFuelPricingSettings(
  fastify: FastifyInstance,
  organizationId?: string
): Promise<FuelPricingSettings> {
  const cacheKey = settingCacheKey(FUEL_PRICING_SETTING_KEY, organizationId);
  const cached = await fastify.cache.get<FuelPricingSettings>(cacheKey);
  if (cached) {
    return cached;
  }

  const stored = await readSetting(fastify.prisma, FUEL_PRICING_SETTING_KEY, organizationId);

  const fallback = resolveDefaultFuelPricing();
  const resolved = parseFuelPricingSettings(stored, fallback);
  await fastify.cache.set(cacheKey, resolved, SETTINGS_CACHE_TTL_SECONDS);
  return resolved;
}

export async function setFuelPricingSettings(
  fastify: FastifyInstance,
  settings: FuelPricingSettings,
  organizationId?: string
): Promise<FuelPricingSettings> {
  const normalized: FuelPricingSettings = {
    pricePerLiter: Math.max(0, settings.pricePerLiter),
    currency: settings.currency.trim().toUpperCase() || DEFAULT_FUEL_CURRENCY,
  };
  const cacheKey = settingCacheKey(FUEL_PRICING_SETTING_KEY, organizationId);

  await writeSetting(
    fastify.prisma,
    FUEL_PRICING_SETTING_KEY,
    normalized as unknown as Prisma.InputJsonValue,
    organizationId
  );

  await fastify.cache.set(cacheKey, normalized, SETTINGS_CACHE_TTL_SECONDS);
  const pattern = organizationId ? `fuel:*:${organizationId}:*` : 'fuel:*';
  await fastify.cache.invalidatePattern(pattern);
  return normalized;
}

export {
  getModuleToggles,
  setModuleToggles,
  TOGGLEABLE_MODULES,
} from './settingsModules.js';
