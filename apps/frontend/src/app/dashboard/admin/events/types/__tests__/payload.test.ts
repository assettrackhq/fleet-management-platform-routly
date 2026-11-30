import { describe, expect, it } from 'vitest';
import { formDefaults } from '../components/formDefaults';
import { editScope, eventTypePayload } from '../payload';

const form = {
  ...formDefaults(undefined),
  name: 'Speeding',
  slug: 'speeding',
  domain: 'ECO_DRIVING' as const,
};

describe('editScope', () => {
  it('gives an org admin only the display of a system type', () => {
    expect(editScope({ isSystem: true }, false)).toBe('display');
    expect(editScope({ isSystem: true }, true)).toBe('system');
    expect(editScope({ isSystem: false }, false)).toBe('all');
    expect(editScope(undefined, false)).toBe('all');
    // A manager can read the type and nothing more.
    expect(editScope({ isSystem: false }, false, false)).toBe('view');
  });
});

describe('eventTypePayload', () => {
  it('sends an org admin display only, which the API accepts', () => {
    expect(Object.keys(eventTypePayload(form, 'display'))).toEqual(['displayConfig']);
  });

  it('sends a SUPER_ADMIN everything but the fields the API locks on a system type', () => {
    const body = eventTypePayload(form, 'system');
    expect(body).toMatchObject({ name: 'Speeding', isActive: true, domain: 'ECO_DRIVING' });
    for (const locked of ['slug', 'triggerType', 'triggerConfig', 'stateMode']) {
      expect(body).not.toHaveProperty(locked);
    }
  });

  it('sends every field of a custom type', () => {
    expect(eventTypePayload(form, 'all')).toMatchObject({
      slug: 'speeding',
      triggerType: 'THRESHOLD',
    });
  });

  it('sends the whole Output tab wherever the scope lets the person change it', () => {
    const edited = {
      ...form,
      outputConfig: { sensors: ['fuel_level' as const, 'door' as const] },
    };
    const outputConfig = { sensors: ['fuel_level', 'door'] };

    expect(eventTypePayload(edited, 'all')).toHaveProperty('outputConfig', outputConfig);
    expect(eventTypePayload(edited, 'system')).toHaveProperty('outputConfig', outputConfig);
    expect(eventTypePayload(edited, 'display')).not.toHaveProperty('outputConfig');
  });
});
