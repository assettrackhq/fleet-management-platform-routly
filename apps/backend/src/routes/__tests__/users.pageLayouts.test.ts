import { Prisma } from '@prisma/client';
import { UpdateUserPreferencesSchema } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { channelsOf } from '../../services/notifications/preferences.js';
import {
  buildChannelChanges,
  buildPreferencesUpdateInput,
  formatPreferencesResponse,
} from '../users/helpers.js';

const STORED = {
  language: 'en',
  timezone: 'UTC',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',
  distanceUnit: 'km',
  speedUnit: 'km/h',
  volumeUnit: 'L',
  mapStyle: 'auto',
  mapZoom: 12,
  showTraffic: false,
  clusterMarkers: true,
  emailDigest: null,
};

const DEFAULTS = channelsOf([]);
const FUEL = { items: { kpis: { x: 0, y: 0, w: 12, h: 2 } }, hidden: ['events'] };

describe('page layouts in user preferences', () => {
  it('reads a stored layout back, and a malformed one as none', () => {
    expect(
      formatPreferencesResponse({ ...STORED, pageLayouts: { fuel: FUEL } }, DEFAULTS).pageLayouts
    ).toEqual({ fuel: FUEL });
    expect(
      formatPreferencesResponse({ ...STORED, pageLayouts: { fuel: { items: 'x' } } }, DEFAULTS)
        .pageLayouts
    ).toBeNull();
    expect(formatPreferencesResponse(STORED, DEFAULTS).pageLayouts).toBeNull();
  });

  it('writes the map as given and clears it on null', () => {
    const body = UpdateUserPreferencesSchema.parse({ pageLayouts: { fuel: FUEL } });
    expect(buildPreferencesUpdateInput(body).pageLayouts).toEqual({ fuel: FUEL });
    const cleared = UpdateUserPreferencesSchema.parse({ pageLayouts: null });
    expect(buildPreferencesUpdateInput(cleared).pageLayouts).toBe(Prisma.DbNull);
  });

  it('refuses keys that are not names and spans that are not cells', () => {
    expect(UpdateUserPreferencesSchema.safeParse({ pageLayouts: { '../x': FUEL } }).success).toBe(
      false
    );
    const negative = { items: { kpis: { x: -1, y: 0, w: 12, h: 2 } }, hidden: [] };
    expect(UpdateUserPreferencesSchema.safeParse({ pageLayouts: { fuel: negative } }).success).toBe(
      false
    );
  });
});

describe('notification channels in user preferences', () => {
  it('reads a category with no row as its default, and a stored row as chosen', () => {
    const shown = formatPreferencesResponse(
      STORED,
      channelsOf([{ category: 'harsh', inApp: false, email: true }])
    ).notifications;
    expect(shown.inApp).toMatchObject({ harsh: false, speeding: true, trip: false });
    expect(shown.email).toMatchObject({ harsh: true, speeding: true, idle: false });
  });

  it('turns the flat request fields into per-category changes', () => {
    const body = UpdateUserPreferencesSchema.parse({
      notifyInAppTrip: true,
      notifyEmailTrip: true,
      notifyEmailFuel: false,
    });
    expect(buildChannelChanges(body)).toEqual({
      trip: { inApp: true, email: true },
      fuel: { email: false },
    });
    expect(buildPreferencesUpdateInput(body)).not.toHaveProperty('notifyInAppTrip');
  });
});
