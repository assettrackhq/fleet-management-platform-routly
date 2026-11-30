import type { FastifyInstance } from 'fastify';
import { readSetting, settingCacheKey, writeSetting } from './settingsStore.js';

const BRANDING_SETTINGS_KEY = 'branding:settings';
const BRANDING_CACHE_TTL_SECONDS = 60;

export interface BrandingSettings {
  logoUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  companyName?: string;
  companyAddress?: string;
  companyPhone?: string;
  companyEmail?: string;
  footerText?: string;
  showPageNumbers: boolean;
  showGeneratedDate: boolean;
}

export function getDefaultBrandingSettings(): BrandingSettings {
  return {
    primaryColor: '#3B82F6',
    secondaryColor: '#6B7280',
    showPageNumbers: true,
    showGeneratedDate: true,
  };
}

export async function getBrandingSettings(
  fastify: FastifyInstance,
  organizationId?: string
): Promise<BrandingSettings> {
  const cacheKey = settingCacheKey(BRANDING_SETTINGS_KEY, organizationId);
  const cached = await fastify.cache.get<BrandingSettings>(cacheKey);
  if (cached) {
    return cached;
  }

  const stored = await readSetting(fastify.prisma, BRANDING_SETTINGS_KEY, organizationId);

  const defaults = getDefaultBrandingSettings();
  const settings: BrandingSettings = stored ? { ...defaults, ...(stored as object) } : defaults;

  await fastify.cache.set(cacheKey, settings, BRANDING_CACHE_TTL_SECONDS);
  return settings;
}

export async function setBrandingSettings(
  fastify: FastifyInstance,
  settings: Partial<BrandingSettings>,
  organizationId?: string
): Promise<BrandingSettings> {
  const cacheKey = settingCacheKey(BRANDING_SETTINGS_KEY, organizationId);

  const current = await getBrandingSettings(fastify, organizationId);
  const updated: BrandingSettings = { ...current, ...settings };

  await writeSetting(fastify.prisma, BRANDING_SETTINGS_KEY, updated as object, organizationId);

  await fastify.cache.set(cacheKey, updated, BRANDING_CACHE_TTL_SECONDS);
  return updated;
}

export async function clearLogoUrl(
  fastify: FastifyInstance,
  organizationId?: string
): Promise<BrandingSettings> {
  return setBrandingSettings(fastify, { logoUrl: undefined }, organizationId);
}
