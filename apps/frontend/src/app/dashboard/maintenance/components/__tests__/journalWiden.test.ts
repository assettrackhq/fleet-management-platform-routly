import { describe, expect, it } from 'vitest';
import { widerPresets } from '../widerPresets';

describe('widerPresets', () => {
  it.each([
    ['7', ['90', '365']],
    ['30', ['90', '365']],
    ['90', ['365']],
    ['365', []],
    ['custom', []],
  ] as const)('offers only longer periods than %s', (preset, expected) => {
    expect(widerPresets(preset).map((option) => option.value)).toEqual(expected);
  });
});
