import { NormalizerService } from 'fleet-telematics-ingest';
import { describe, expect, it } from 'vitest';

describe('NormalizerService', () => {
  it('converts speed from m/s to km/h for queclink devices', () => {
    const normalizer = new NormalizerService();
    normalizer.setDeviceConfig('1', { trackerType: 'queclink' });

    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'position.speed': 10,
      'position.latitude': 40,
      'position.longitude': -74,
      'position.valid': true,
    });

    expect(normalized?.speed).toBe(36);
  });

  it('rejects timestamps too far in the future', () => {
    const normalizer = new NormalizerService();
    const futureTimestamp = Math.floor((Date.now() + 120_000) / 1000);

    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: futureTimestamp,
    });

    expect(normalized).toBeNull();
  });

  it('treats null island coordinates as invalid', () => {
    const normalizer = new NormalizerService();

    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'position.latitude': 0,
      'position.longitude': 0,
    });

    expect(normalized?.lat).toBeNull();
    expect(normalized?.lon).toBeNull();
    expect(normalized?.positionValid).toBe(false);
  });

  it('uses ident-based config when deviceId is missing', () => {
    const normalizer = new NormalizerService();
    normalizer.setIdentConfig('imei-123', { trackerType: 'queclink' });

    const normalized = normalizer.normalizeWithIdent({
      ident: 'imei-123',
      timestamp: 1_704_067_200,
      'position.speed': 10,
      'position.latitude': 40,
      'position.longitude': -74,
    });

    expect(normalized?.speed).toBe(36);
  });

  it('applies initial mileage offset when configured', () => {
    const normalizer = new NormalizerService();
    normalizer.setDeviceConfig('1', { trackerType: 'queclink' }, { initialMileage: 50 });

    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'vehicle.mileage': 1000,
    });

    expect(normalized?.mileage).toBe(51);
  });

  it('normalizes movement status to boolean', () => {
    const normalizer = new NormalizerService();
    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'movement.status': 1,
    });

    expect(normalized?.movement).toBe(true);
  });

  it('extracts a driver key from common iButton/RFID fields', () => {
    const normalizer = new NormalizerService();
    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'ibutton.code': 'A1B2C3D4',
    });

    expect(normalized?.driverKey).toBe('A1B2C3D4');
  });

  it('treats a zero / empty iButton value as no driver key', () => {
    const normalizer = new NormalizerService();
    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'io.78': 0,
    });

    expect(normalized?.driverKey).toBeUndefined();
  });

  it('does not fail ingest when a sensor source is not a string', () => {
    const normalizer = new NormalizerService();
    normalizer.setDeviceConfig('1', {
      trackerType: 'custom',
      speed: { source: 7 as unknown as string, unit: 'kmh' },
    });

    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'position.speed': 10,
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.speed).toBeNull();
  });

  it('uses a configured driver key source override', () => {
    const normalizer = new NormalizerService();
    normalizer.setDeviceConfig('1', { driverKey: { source: 'custom.driver' } });

    const normalized = normalizer.normalize({
      'device.id': 1,
      timestamp: 1_704_067_200,
      'custom.driver': 99887766,
    });

    expect(normalized?.driverKey).toBe('99887766');
  });
});
