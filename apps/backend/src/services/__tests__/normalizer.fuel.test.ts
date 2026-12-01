import { NormalizerService } from 'fleet-telematics-engine';
import { describe, expect, it } from 'vitest';

describe('NormalizerService', () => {
  it('applies fuel tank volume for percent fuel sensors', () => {
    const normalizer = new NormalizerService();
    normalizer.setDeviceConfig('1', { trackerType: 'teltonika' }, { fuelTankVolume: 60 });

    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'can.fuel.level': 50,
    });

    expect(normalized?.fuelLevel).toBe(30);
  });

  it('interpolates a raw fuel sensor against its calibration table', () => {
    const normalizer = new NormalizerService();
    normalizer.setDeviceConfig('1', {
      trackerType: 'custom',
      fuel: {
        source: 'adc.1',
        type: 'raw',
        calibration: [
          { raw: 100, liters: 0 },
          { raw: 500, liters: 100 },
        ],
      },
    });

    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'adc.1': 300,
    });

    expect(normalized?.fuelLevel).toBe(50);
  });

  it('reports no fuel level for a calibration table of the wrong shape', () => {
    // The vehicle form used to save `{ x, y }`. Counting the points was enough
    // to accept the table, and interpolating it produced NaN — which passed the
    // range check and was written to the telemetry row as the fuel level.
    const normalizer = new NormalizerService();
    normalizer.setDeviceConfig('1', {
      trackerType: 'custom',
      fuel: {
        source: 'adc.1',
        type: 'raw',
        calibration: [
          { x: 100, y: 0 },
          { x: 500, y: 100 },
        ] as unknown as { raw: number; liters: number }[],
      },
    });

    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'adc.1': 300,
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.fuelLevel).toBeNull();
  });
});
