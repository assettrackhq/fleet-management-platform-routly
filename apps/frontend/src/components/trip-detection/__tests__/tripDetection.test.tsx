import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ShownSource } from '@/components/profile-inheritance/useProfileLayer';
import i18n from '@/i18n';
import type { TripProfile } from '@/lib/api';
import { TripDetectionFields } from '../TripDetectionFields';
import type { TripSensorOptions } from '../TripSensorSelects';

const DEFAULTS: TripProfile = {
  detection: ['ignition', 'speed'],
  speedThreshold: 3,
  idleTimeoutMs: 600_000,
  minTripDurationMs: 60_000,
  minTripDistanceKm: 0.3,
  minMovingSpeed: 3,
  minMovingMs: 60_000,
  ignitionOffGraceMs: 60_000,
  maxGapMs: 0,
  maxValidSpeedKmh: 0,
  ignitionSensor: null,
  privateSensor: null,
};

const SENSORS: TripSensorOptions = { ignition: ['key_switch'], privateUse: ['private_use'] };

const t = (key: string, options?: Record<string, unknown>) => i18n.t(key as never, options);

function draw(
  props: {
    value?: TripProfile;
    unpowered?: boolean;
    sensors?: TripSensorOptions;
    sourceOf?: (key: string) => ShownSource | undefined;
  } = {}
) {
  render(
    <TripDetectionFields
      value={props.value ?? DEFAULTS}
      onChange={vi.fn()}
      disabled={false}
      sourceOf={props.sourceOf ?? (() => ({ own: false, scope: 'SYSTEM' }))}
      scope="VEHICLE"
      unpowered={props.unpowered}
      sensors={props.sensors}
    />
  );
}

describe('TripDetectionFields', () => {
  it('offers ignition, its stop time and its sensor to a powered unit', () => {
    draw({ sensors: SENSORS });
    expect(screen.getByText(t('tripDetection.detection.ignition'))).toBeInTheDocument();
    expect(screen.getByLabelText(t('tripDetection.fields.ignitionOffGraceMs'))).toBeInTheDocument();
    expect(screen.getByLabelText(t('tripDetection.fields.ignitionSensor'))).toBeInTheDocument();
    expect(screen.getByLabelText(t('tripDetection.fields.privateSensor'))).toBeInTheDocument();
  });

  it('gives a trailer no ignition option, field or sensor', () => {
    draw({ unpowered: true, sensors: SENSORS });
    expect(screen.queryByText(t('tripDetection.detection.ignition'))).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(t('tripDetection.fields.ignitionOffGraceMs'))
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(t('tripDetection.fields.ignitionSensor'))
    ).not.toBeInTheDocument();
    expect(screen.getByText(t('tripDetection.unpowered'))).toBeInTheDocument();
  });

  it('shows stored values in the units a person reads', () => {
    draw();
    expect(screen.getByLabelText(t('tripDetection.fields.idleTimeoutMs'))).toHaveValue(10);
    expect(screen.getByLabelText(t('tripDetection.fields.minTripDistanceKm'))).toHaveValue(300);
  });

  it('reads a zero that turns a check off as "off", not as a value', () => {
    draw();
    const off = t('profileInheritance.effective', {
      value: t('tripDetection.off'),
      source: t('profileInheritance.source.SYSTEM'),
    });
    // The max gap and the max valid speed are both 0 by default.
    expect(screen.getAllByText(off)).toHaveLength(2);
  });

  it('names where each value comes from', () => {
    draw({
      sourceOf: (key) =>
        key === 'idleTimeoutMs'
          ? { own: false, scope: 'GROUP', groupId: 'g1', groupName: 'North' }
          : key === 'speedThreshold'
            ? { own: true }
            : { own: false, scope: 'ORGANIZATION' },
    });
    const group = t('profileInheritance.source.GROUP', { name: 'North' });
    const own = t('profileInheritance.own.VEHICLE');
    expect(screen.getByText(new RegExp(`· ${group}$`))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`· ${own}$`))).toBeInTheDocument();
  });
});
