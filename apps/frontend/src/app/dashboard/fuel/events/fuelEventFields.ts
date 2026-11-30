import type { TFunction } from 'i18next';
import type { FuelEventRow } from '@/lib/api';
import { formatNumber } from '@/lib/locale';

const ONE_DECIMAL = { maximumFractionDigits: 1 };

function numberOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** The tank either side, in litres, where the detector recorded both. */
export function fuelLevels(
  row: Pick<FuelEventRow, 'data'>
): { before: number; after: number } | null {
  const before = numberOf(row.data?.previousLevel);
  const after = numberOf(row.data?.newLevel);
  if (before === null || after === null) return null;
  return { before, after };
}

/** The tank before and after, in litres, where the detector recorded both. */
export function fuelLevelChange(t: TFunction, row: Pick<FuelEventRow, 'data'>): string | null {
  const levels = fuelLevels(row);
  if (levels === null) return null;
  return t('recordTables.fuel.levelChange', {
    before: formatNumber(levels.before, ONE_DECIMAL),
    after: formatNumber(levels.after, ONE_DECIMAL),
  });
}

export function fuelVolume(t: TFunction, row: Pick<FuelEventRow, 'volume'>): string | null {
  if (row.volume === null || row.volume === undefined) return null;
  return `${formatNumber(row.volume, ONE_DECIMAL)} ${t('format.units.l')}`;
}

export function isSuddenDrain(row: Pick<FuelEventRow, 'type' | 'data'>): boolean {
  return row.type === 'FUEL_DRAIN' && row.data?.drainType === 'sudden';
}

/** A drain's character; fills have none. */
export function drainTypeLabel(t: TFunction, row: Pick<FuelEventRow, 'type' | 'data'>) {
  if (row.type !== 'FUEL_DRAIN') return null;
  return isSuddenDrain(row)
    ? t('recordTables.fuel.drainSudden')
    : t('recordTables.fuel.drainGradual');
}

export function fuelPlace(row: Pick<FuelEventRow, 'lat' | 'lon'>): string | null {
  if (row.lat === null || row.lat === undefined || row.lon === null || row.lon === undefined) {
    return null;
  }
  return `${row.lat.toFixed(4)}, ${row.lon.toFixed(4)}`;
}
