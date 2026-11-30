import { describe, expect, it } from 'vitest';
import { saveBody, trackerParam } from '../schemas.js';

describe('trackerParam (sensor mapping scope)', () => {
  it('accepts every known tracker family', () => {
    for (const trackerType of ['teltonika', 'queclink', 'concox', 'ruptela', 'custom']) {
      expect(trackerParam.parse({ trackerType }).trackerType).toBe(trackerType);
    }
  });

  it('rejects an unknown family instead of saving under it', () => {
    expect(() => trackerParam.parse({ trackerType: 'carrier-pigeon' })).toThrow();
  });
});

describe('saveBody (sensor mapping write)', () => {
  const definitions = {
    speed: { type: 'measurement', sources: ['position.speed'], unit: 'km/h' },
  } as const;

  it('edits the organization mapping unless system is set', () => {
    expect(saveBody.parse({ definitions }).system).toBe(false);
  });

  it('rejects definitions that are not sensor shapes', () => {
    expect(() => saveBody.parse({ definitions: { speed: 42 }, system: false })).toThrow();
  });
});
