import { EventTypeLabels, EventTypes, isCalculatorOwnedSlug } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import type { NormalizedMessage } from '../../../types/index.js';
import { createEventFromTrigger, evaluateTrigger } from '../index.js';
import type { MergedEventConfig } from '../types.js';

/**
 * Events reach the database from two producers — the dedicated calculators and
 * the configurable trigger engine — and they used to speak different languages.
 * These pin the single vocabulary they now share.
 */

function config(overrides: Partial<MergedEventConfig> = {}): MergedEventConfig {
  return {
    id: 'cfg1',
    slug: 'low_fuel',
    name: 'Low fuel',
    organizationId: null,
    domain: 'FUEL',
    severity: 'WARNING',
    triggerType: 'THRESHOLD',
    effectiveTriggerConfig: { field: 'fuel_level', operator: 'lt', value: 15 },
    isEnabled: true,
    ...overrides,
  } as MergedEventConfig;
}

// `fuel_level` is the parameter name a config uses; the message field it reads
// is `fuelLevel`.
const message = {
  timestamp: new Date('2026-08-13T10:00:00Z'),
  speed: 0,
  fuelLevel: 9,
  rawData: {},
} as unknown as NormalizedMessage;

describe('event vocabulary', () => {
  it('gives every known type a label, so none renders as a raw constant', () => {
    for (const type of EventTypes) {
      expect(EventTypeLabels[type], `no label for ${type}`).toBeTruthy();
    }
  });

  it('treats trip, idle and speeding as owned by the calculators', () => {
    // The calculators emit these as *_START/*_END pairs carrying distance,
    // duration and speeds; a second flat event would be the same trip again.
    expect(isCalculatorOwnedSlug('trip')).toBe(true);
    expect(isCalculatorOwnedSlug('idle')).toBe(true);
    expect(isCalculatorOwnedSlug('speeding')).toBe(true);
  });

  it('treats geofence entry and exit as owned by the geofence calculator', () => {
    expect(isCalculatorOwnedSlug('geofence_enter')).toBe(true);
    expect(isCalculatorOwnedSlug('geofence_exit')).toBe(true);
    // A custom GEOFENCE type watching one zone stays the trigger engine's.
    expect(isCalculatorOwnedSlug('depot_arrival')).toBe(false);
  });

  it('treats the harsh and fuel types as owned by their calculators', () => {
    for (const slug of [
      'harsh_acceleration',
      'harsh_braking',
      'harsh_cornering',
      'fuel_fill',
      'fuel_drain',
    ]) {
      expect(isCalculatorOwnedSlug(slug), slug).toBe(true);
    }
  });

  it('leaves the types only the trigger engine produces to the trigger engine', () => {
    for (const slug of ['stop', 'parking', 'engine_hours', 'low_fuel']) {
      expect(isCalculatorOwnedSlug(slug), slug).toBe(false);
    }
  });

  it('matches slugs regardless of case', () => {
    expect(isCalculatorOwnedSlug('SPEEDING')).toBe(true);
  });
});

describe('configurable trigger engine', () => {
  it('stays silent for a phenomenon a calculator already reports', async () => {
    const result = await evaluateTrigger(
      message,
      config({
        slug: 'speeding',
        effectiveTriggerConfig: { field: 'speed', operator: 'gt', value: -1 },
      })
    );
    // The condition holds — any speed is above -1 — so only ownership can
    // suppress it.
    expect(result.triggered).toBe(false);
  });

  it('still fires for a type it alone owns', async () => {
    const result = await evaluateTrigger(message, config());
    expect(result.triggered).toBe(true);
  });

  it('names its events with the uppercased slug', () => {
    const event = createEventFromTrigger('veh1', config(), message, { value: 9 });
    expect(event.type).toBe('LOW_FUEL');
    expect(EventTypes).toContain(event.type);
  });

  it('writes a hyphenated slug as the code its readers look it up by', () => {
    const event = createEventFromTrigger('veh1', config({ slug: 'door-open' }), message, {});
    expect(event.type).toBe('DOOR_OPEN');
  });

  it('respects the enabled flag before anything else', async () => {
    const result = await evaluateTrigger(message, config({ isEnabled: false }));
    expect(result.triggered).toBe(false);
  });
});
