import { describe, expect, it } from 'vitest';
import { isInheritedSensor, mergeSensorDefinitions } from '@/lib/sensorMerge';
import type { SensorDefinitions, TrackerMapping } from '@/lib/types';

/**
 * The organisation rung merged over the system rung, by sensor name. The
 * dangerous direction is an edit hiding a system value without saying so —
 * every merge here asserts which rung each sensor comes from.
 */
const system: SensorDefinitions = {
  pto: { type: 'digital', sources: ['io_239'], invert: false },
  fuel: { type: 'measurement', sources: ['io_9'], scale: 1, offset: 0 },
};

const organization: SensorDefinitions = {
  fuel: { type: 'measurement', sources: ['io_9'], scale: 2, offset: 0 },
};

function mapping(): TrackerMapping {
  return {
    trackerType: 'teltonika',
    system: { trackerType: 'teltonika', organizationId: null, definitions: system, updatedAt: '' },
    organization: {
      trackerType: 'teltonika',
      organizationId: 'org-1',
      definitions: organization,
      updatedAt: '',
    },
  };
}

describe('mergeSensorDefinitions', () => {
  it('layers the organisation rung over the system rung by sensor name', () => {
    const { merged, definitions } = mergeSensorDefinitions(mapping(), null);

    expect(merged.pto).toEqual(system.pto);
    expect(merged.fuel).toEqual(organization.fuel);
    expect(isInheritedSensor(definitions, 'pto')).toBe(true);
    expect(isInheritedSensor(definitions, 'fuel')).toBe(false);
  });

  it('shows the saved document until somebody edits', () => {
    const { definitions, merged } = mergeSensorDefinitions(mapping(), null);

    expect(definitions).toEqual(organization);
    expect(Object.keys(merged).sort()).toEqual(['fuel', 'pto']);
  });

  it('lets a draft replace the saved organisation document wholesale', () => {
    const draft: SensorDefinitions = {
      door: { type: 'digital', sources: ['io_1'], invert: false },
    };
    const { definitions, merged } = mergeSensorDefinitions(mapping(), draft);

    expect(definitions).toEqual(draft);
    // The organisation's fuel override is gone from the draft, so the system
    // value shows through again rather than vanishing.
    expect(merged.fuel).toEqual(system.fuel);
    expect(merged.door).toEqual(draft.door);
    expect(isInheritedSensor(definitions, 'fuel')).toBe(true);
  });

  it('merges nothing when neither rung exists yet', () => {
    const { definitions, merged } = mergeSensorDefinitions({ trackerType: 'custom' }, null);

    expect(definitions).toEqual({});
    expect(merged).toEqual({});
  });
});
