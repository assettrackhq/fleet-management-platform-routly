import { Prisma } from '@prisma/client';
import { PageLayoutsSchema, TableColumnsSchema, type UpdateUserPreferences } from '@routly/shared';
import type { FastifyRequest } from 'fastify';
import type { z } from 'zod';
import {
  type ChannelChanges,
  type ChannelPreferences,
  NOTIFICATION_CATEGORIES,
} from '../../services/notifications/preferences.js';
import { unauthorized } from '../../utils/httpErrors.js';
import type { userPreferencesSchema } from './schemas.js';

export function getUserId(request: FastifyRequest): string {
  const userId = request.userId;
  if (!userId) {
    unauthorized('User not authenticated');
  }
  return userId;
}

export function formatPreferencesResponse(
  prefs: {
    language: string;
    timezone: string;
    dateFormat: string;
    timeFormat: string;
    distanceUnit: string;
    speedUnit: string;
    volumeUnit: string;
    mapStyle: string;
    mapZoom: number;
    showTraffic: boolean;
    clusterMarkers: boolean;
    emailDigest: string | null;
    fleetColumns?: unknown;
    tableColumns?: unknown;
    pageLayouts?: unknown;
  },
  channels: ChannelPreferences
): z.infer<typeof userPreferencesSchema> {
  // Parsed rather than cast: a stored layout that no longer fits the schema
  // reads as "no layout", and the screen falls back to its default.
  const layouts = PageLayoutsSchema.safeParse(prefs.pageLayouts);
  const tables = TableColumnsSchema.safeParse(prefs.tableColumns);
  return {
    fleetColumns: Array.isArray(prefs.fleetColumns) ? (prefs.fleetColumns as string[]) : null,
    tableColumns: tables.success ? tables.data : null,
    pageLayouts: layouts.success ? layouts.data : null,
    language: prefs.language,
    timezone: prefs.timezone,
    dateFormat: prefs.dateFormat,
    timeFormat: prefs.timeFormat,
    distanceUnit: prefs.distanceUnit,
    speedUnit: prefs.speedUnit,
    volumeUnit: prefs.volumeUnit,
    mapStyle: prefs.mapStyle,
    mapZoom: prefs.mapZoom,
    showTraffic: prefs.showTraffic,
    clusterMarkers: prefs.clusterMarkers,
    notifications: {
      inApp: Object.fromEntries(
        NOTIFICATION_CATEGORIES.map((category) => [category, channels[category].inApp])
      ) as Record<(typeof NOTIFICATION_CATEGORIES)[number], boolean>,
      email: Object.fromEntries(
        NOTIFICATION_CATEGORIES.map((category) => [category, channels[category].email])
      ) as Record<(typeof NOTIFICATION_CATEGORIES)[number], boolean>,
      emailDigest: prefs.emailDigest,
    },
  };
}

/**
 * Only ever sets plain scalar fields, so the result serves both halves of an
 * upsert. Typed as the update input it could not be reused for the create side,
 * and creating a row would need a separate hand-rolled step.
 */
export type PreferencesWriteInput = Partial<
  Omit<Prisma.UserPreferencesUncheckedCreateInput, 'userId' | 'id'>
>;

export function buildPreferencesUpdateInput(data: UpdateUserPreferences): PreferencesWriteInput {
  const updateData: PreferencesWriteInput = {};

  if (data.fleetColumns !== undefined) updateData.fleetColumns = data.fleetColumns ?? Prisma.DbNull;
  if (data.tableColumns !== undefined) updateData.tableColumns = data.tableColumns ?? Prisma.DbNull;
  if (data.pageLayouts !== undefined) updateData.pageLayouts = data.pageLayouts ?? Prisma.DbNull;
  if (data.language !== undefined) updateData.language = data.language;
  if (data.timezone !== undefined) updateData.timezone = data.timezone;
  if (data.dateFormat !== undefined) updateData.dateFormat = data.dateFormat;
  if (data.timeFormat !== undefined) updateData.timeFormat = data.timeFormat;

  if (data.distanceUnit !== undefined) updateData.distanceUnit = data.distanceUnit;
  if (data.speedUnit !== undefined) updateData.speedUnit = data.speedUnit;
  if (data.volumeUnit !== undefined) updateData.volumeUnit = data.volumeUnit;

  if (data.mapStyle !== undefined) updateData.mapStyle = data.mapStyle;
  if (data.mapZoom !== undefined) updateData.mapZoom = data.mapZoom;
  if (data.showTraffic !== undefined) updateData.showTraffic = data.showTraffic;
  if (data.clusterMarkers !== undefined) updateData.clusterMarkers = data.clusterMarkers;

  if (data.emailDigest !== undefined) {
    updateData.emailDigest = data.emailDigest;
  }

  return updateData;
}

/** The per-category channel changes a request carries, from its flat `notifyInApp…`/`notifyEmail…` fields. */
export function buildChannelChanges(data: UpdateUserPreferences): ChannelChanges {
  const changes: ChannelChanges = {};
  for (const category of NOTIFICATION_CATEGORIES) {
    const name = category.charAt(0).toUpperCase() + category.slice(1);
    const inApp = data[`notifyInApp${name}` as keyof UpdateUserPreferences];
    const email = data[`notifyEmail${name}` as keyof UpdateUserPreferences];
    if (typeof inApp === 'boolean') changes[category] = { ...changes[category], inApp };
    if (typeof email === 'boolean') changes[category] = { ...changes[category], email };
  }
  return changes;
}
