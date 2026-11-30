import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import type { FuelProfile } from '@/lib/api';
import { layerDiff } from '../../profile-inheritance/layerDiff';
import { FuelModuleFields } from '../FuelModuleFields';
import { toShown, toStored } from '../fields';

const DEFAULTS: FuelProfile = {
  enabled: true,
  levelSensors: [],
  minFillLiters: 5,
  fillSettleMs: 0,
  ignoreFillWhileMoving: false,
  fillMergeMs: 600_000,
  minDrainLiters: 5,
  maxDrainRateLps: 1,
  detectDrainWhileMoving: false,
  drainIgnition: 'any',
  drainTimeThresholdMs: 300_000,
  drainMergeMs: 600_000,
  smoothingWindow: 3,
  noiseFilterLiters: 2,
  maxJumpLiters: 200,
  movingSpeedKmh: 5,
  consumptionMethod: 'sensor',
  normLPer100Km: 0,
  normIdleLPerHour: 0,
  seasonalMultiplier: 1,
  seasonalMonths: [],
};

const label = (key: keyof FuelProfile) => i18n.t(`fuelModule.fields.${key}`);

function draw(value: FuelProfile, sensors?: { id: string; name: string }[]) {
  render(
    <FuelModuleFields value={value} inherited={DEFAULTS} onChange={vi.fn()} sensors={sensors} />
  );
}

describe('fuel module fields', () => {
  it('stores only what differs from the level above', () => {
    expect(layerDiff({ ...DEFAULTS, minDrainLiters: 9 }, DEFAULTS)).toEqual({ minDrainLiters: 9 });
    expect(layerDiff(DEFAULTS, DEFAULTS)).toEqual({});
  });

  it('edits minutes while the API keeps milliseconds', () => {
    const minutes = { scale: 60_000 };
    expect(toShown(minutes, 600_000)).toBe(10);
    expect(toStored(minutes, 2.5)).toBe(150_000);
  });

  it('shows the norm fields only when consumption is by norm', () => {
    draw(DEFAULTS);
    expect(screen.queryByLabelText(label('normLPer100Km'))).toBeNull();
    expect(screen.getByLabelText(label('minDrainLiters'))).toBeTruthy();
  });

  it('shows the norm with its seasonal multiplier when consumption is by norm', () => {
    draw({ ...DEFAULTS, consumptionMethod: 'rate' });
    expect(screen.getByLabelText(label('normLPer100Km'))).toBeTruthy();
    expect(screen.getByLabelText(label('seasonalMultiplier'))).toBeTruthy();
  });

  it('hides the criteria of a unit whose fuel calculation is off', () => {
    draw({ ...DEFAULTS, enabled: false });
    expect(screen.queryByLabelText(label('minFillLiters'))).toBeNull();
  });

  it('offers the unit its fuel level sensors, summed when several are chosen', () => {
    draw({ ...DEFAULTS, levelSensors: ['t2'] }, [
      { id: 't1', name: 'Tank left' },
      { id: 't2', name: 'Tank right' },
    ]);
    expect((screen.getByLabelText('Tank left') as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText('Tank right') as HTMLInputElement).checked).toBe(true);
  });

  it('keeps a tank chosen on the shared mapping chosen once the unit has its own list', () => {
    draw({ ...DEFAULTS, levelSensors: ['mapping:tank_b'] }, [
      { id: 'sensor_1', name: 'fuelLevel' },
      { id: 'sensor_2', name: 'tank_b' },
    ]);
    expect((screen.getByLabelText('fuelLevel') as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText('tank_b') as HTMLInputElement).checked).toBe(true);
  });

  it('names the group a unit inherits a value from, and the fleet for the rest', () => {
    render(
      <FuelModuleFields
        value={{ ...DEFAULTS, minDrainLiters: 10 }}
        inherited={{ ...DEFAULTS, minDrainLiters: 10 }}
        onChange={vi.fn()}
        source={{
          of: (key) =>
            key === 'minDrainLiters'
              ? { own: false, scope: 'GROUP', groupId: 'g1', groupName: 'Long-haul' }
              : { own: false, scope: 'ORGANIZATION' },
          scope: 'VEHICLE',
        }}
      />
    );
    const effective = (value: string, source: string) =>
      i18n.t('profileInheritance.effective', { value, source });
    const litres = (n: number) => `${n} ${i18n.t('fuelModule.units.l')}`;
    const group = i18n.t('profileInheritance.source.GROUP', { name: 'Long-haul' });
    const fleet = i18n.t('profileInheritance.source.ORGANIZATION');
    expect(screen.getByText(effective(litres(10), group))).toBeTruthy();
    expect(screen.getAllByText(effective(litres(5), fleet)).length).toBeGreaterThan(0);
  });
});
