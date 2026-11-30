import { EventTypeLabels, EventTypes, LEGACY_EVENT_TYPES } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { DEFAULT_EVENT_BADGE, eventBadgeClass as eventTypeColor } from '@/lib/eventAppearance';

describe('event badges', () => {
  it('colours every type the product emits', () => {
    for (const type of EventTypes) {
      expect(eventTypeColor(type), `no colour for ${type}`).not.toBe(DEFAULT_EVENT_BADGE);
    }
  });

  it('still renders history written under the retired vocabulary', () => {
    // Before the calculators reported trips, these flat events were the only
    // record of them, so they cannot simply be dropped from the UI.
    for (const type of LEGACY_EVENT_TYPES) {
      expect(EventTypeLabels[type], `no label for ${type}`).toBeTruthy();
      expect(eventTypeColor(type), `no colour for ${type}`).not.toBe(DEFAULT_EVENT_BADGE);
    }
  });

  it('keeps the retired types out of what the product offers', () => {
    for (const type of LEGACY_EVENT_TYPES) {
      expect(EventTypes).not.toContain(type);
    }
  });

  it('falls back to a readable badge for an operator’s own event type', () => {
    // Custom types come from the admin screens and cannot be enumerated here;
    // an unstyled badge is what the previous undefined lookup produced.
    expect(eventTypeColor('TYRE_PRESSURE_LOW')).toBe(DEFAULT_EVENT_BADGE);
  });
});
