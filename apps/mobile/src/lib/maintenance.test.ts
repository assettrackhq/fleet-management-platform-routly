import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import i18n from '@/i18n';
import type { MaintenanceLeg } from '@/types';
import {
  canEditRecord,
  canManageRecord,
  expiryTone,
  isManagerLike,
  legLabel,
  planStatusTone,
} from './maintenance';

function leg(overrides: Partial<MaintenanceLeg>): MaintenanceLeg {
  return {
    basis: 'DISTANCE',
    status: 'OK',
    remaining: 100,
    dueAt: 100,
    progress: 0.5,
    hasReading: true,
    readingBehindOrigin: false,
    ...overrides,
  };
}

describe('the plan status tone', () => {
  it('maps every status to a badge, with nothing neutral', () => {
    expect(planStatusTone('OK')).toBe('success');
    expect(planStatusTone('DUE_SOON')).toBe('warning');
    expect(planStatusTone('OVERDUE')).toBe('danger');
  });
});

describe('the nearest leg in words', () => {
  beforeAll(() => i18n.changeLanguage('en'));
  afterAll(() => i18n.changeLanguage('en'));

  it('counts down in the units of its own axis', () => {
    expect(legLabel(leg({ basis: 'DISTANCE', remaining: 1250 }))).toBe('1,250 km left');
    expect(legLabel(leg({ basis: 'ENGINE_HOURS', remaining: 42, dueAt: 42 }))).toBe('42 h left');
  });

  it('says overdue past zero rather than counting up', () => {
    expect(legLabel(leg({ remaining: -5 }))).toBe('overdue');
    expect(legLabel(leg({ basis: 'ENGINE_HOURS', remaining: 0, dueAt: 0 }))).toBe('overdue');
  });

  it('says there is no reading instead of reading zero', () => {
    expect(legLabel(leg({ hasReading: false, remaining: 0 }))).toBe('no reading');
  });

  it('speaks the chosen language, with its own digit grouping', async () => {
    await i18n.changeLanguage('es');
    expect(legLabel(leg({ basis: 'DISTANCE', remaining: 12500 }))).toBe('quedan 12.500 km');
    expect(legLabel(leg({ remaining: -5 }))).toBe('vencido');
    await i18n.changeLanguage('en');
  });

  it('renders the calendar leg as a date, not a number', () => {
    expect(
      legLabel(leg({ basis: 'TIME', remaining: 9, dueAt: '2026-11-01T00:00:00.000Z' }))
    ).toMatch(/due /);
  });
});

describe('the document watch bands', () => {
  const NOW = new Date('2026-10-06T12:00:00.000Z').getTime();
  const day = 24 * 60 * 60 * 1000;
  const iso = (ms: number) => new Date(ms).toISOString();

  it('calls the past expired and the next 30 days expiring', () => {
    expect(expiryTone(iso(NOW - day), NOW)).toBe('danger');
    expect(expiryTone(iso(NOW + 29 * day), NOW)).toBe('warning');
  });

  it('stays quiet past the band, without a date, or without a parse', () => {
    expect(expiryTone(iso(NOW + 31 * day), NOW)).toBeNull();
    expect(expiryTone(null, NOW)).toBeNull();
    expect(expiryTone(undefined, NOW)).toBeNull();
    expect(expiryTone('not-a-date', NOW)).toBeNull();
  });
});

describe('who may touch a record', () => {
  it('lets managers through and strangers nowhere', () => {
    expect(isManagerLike('MANAGER')).toBe(true);
    expect(isManagerLike('ADMIN')).toBe(true);
    expect(isManagerLike('USER')).toBe(false);
    expect(canEditRecord(undefined)).toBe(false);
    expect(canEditRecord(null)).toBe(false);
  });

  // The record payload carries no createdById (see lib/maintenance.ts), so a
  // signed-in USER is offered the buttons and the server enforces ownership.
  it('offers a USER buttons only on rows they created', () => {
    const user = { id: 'u1', role: 'USER' as const };
    expect(canEditRecord(user)).toBe(true);
    expect(canManageRecord(user, { id: 'r1', createdById: 'u1' })).toBe(true);
    expect(canManageRecord(user, { id: 'r2', createdById: 'u2' })).toBe(false);
    expect(canManageRecord(user, { id: 'r3', createdById: null })).toBe(false);
  });
});
