import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_TRACCAR_CONFIG, loadTraccarConfig } from '../config.js';

const VARS = ['TRACCAR_TIME_SOURCE', 'TRACCAR_MILEAGE_SOURCE', 'TRACCAR_SPEED_UNIT'] as const;

afterEach(() => {
  for (const name of VARS) delete process.env[name];
});

describe('loadTraccarConfig', () => {
  it('defaults to a stock Traccar: fixTime, totalDistance, knots', () => {
    expect(loadTraccarConfig()).toEqual({
      timeSource: 'fixTime',
      mileageSource: 'totalDistance',
      speedUnit: 'knots',
    });
    expect(loadTraccarConfig()).toEqual(DEFAULT_TRACCAR_CONFIG);
  });

  it('reads each variable from the environment', () => {
    process.env.TRACCAR_TIME_SOURCE = 'deviceTime';
    process.env.TRACCAR_MILEAGE_SOURCE = 'odometer';
    process.env.TRACCAR_SPEED_UNIT = 'kmh';

    expect(loadTraccarConfig()).toEqual({
      timeSource: 'deviceTime',
      mileageSource: 'odometer',
      speedUnit: 'kmh',
    });
  });

  it(`treats an empty variable as unset, which is what compose \${VAR:-} passes`, () => {
    process.env.TRACCAR_TIME_SOURCE = '';
    process.env.TRACCAR_MILEAGE_SOURCE = '   ';

    expect(loadTraccarConfig()).toEqual(DEFAULT_TRACCAR_CONFIG);
  });

  it('falls back per field, so one bad value cannot reset the others', () => {
    process.env.TRACCAR_TIME_SOURCE = 'nonsense';
    process.env.TRACCAR_SPEED_UNIT = 'kmh';

    expect(loadTraccarConfig()).toEqual({
      timeSource: 'fixTime',
      mileageSource: 'totalDistance',
      speedUnit: 'kmh',
    });
  });
});
