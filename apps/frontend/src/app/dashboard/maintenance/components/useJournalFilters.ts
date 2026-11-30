import { useState } from 'react';
import type { RecordSort } from '@/components/records';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { useUrlFilters } from '@/lib/urlState';
import { toJournalSort } from '../journalSorts';
import type { JournalPreset } from './JournalFilters';
import { presetRange } from './periodRange';

/** The order lives in the URL, like the trips and fuel tables. */
const DEFAULTS = { sort: 'performedAt', dir: 'desc' };

/**
 * The journal's filters and order. The order is shareable; the rest
 * stays with the tab, which is remounted only by leaving it.
 */
export function useJournalFilters(pinnedVehicleId?: string) {
  const [preset, setPreset] = useState<JournalPreset>('30');
  const [custom, setCustom] = useState(() => presetRange('30'));
  const [pickedVehicleId, setVehicleId] = useState('all');
  const [planId, setPlanId] = useState('all');
  const performer = useDebouncedSearch('');
  const [url, setUrl] = useUrlFilters(DEFAULTS);

  const vehicleId = pinnedVehicleId ?? pickedVehicleId;
  const range = preset === 'custom' ? custom : presetRange(preset);
  const sort: RecordSort = {
    field: toJournalSort(url.sort || 'performedAt'),
    direction: url.dir === 'asc' ? 'asc' : 'desc',
  };

  // One cut for the page and the export: the file holds exactly what is shown.
  const cut = {
    ...(vehicleId !== 'all' ? { vehicleId } : {}),
    ...(planId !== 'all' ? { planId } : {}),
    ...(performer.debounced.trim() ? { vendor: performer.debounced.trim() } : {}),
    from: range.from,
    to: range.to,
  };
  const query = { ...cut, sort: toJournalSort(sort.field), dir: sort.direction };

  const handleSort = (next: RecordSort) => {
    setUrl({ sort: toJournalSort(next.field), dir: next.direction });
  };

  // What differs from the defaults: the badge on the phone's Filters button.
  const activeCount =
    (preset !== '30' ? 1 : 0) +
    (!pinnedVehicleId && pickedVehicleId !== 'all' ? 1 : 0) +
    (planId !== 'all' ? 1 : 0) +
    (performer.value.trim() ? 1 : 0);
  const reset = () => {
    setPreset('30');
    setCustom(presetRange('30'));
    setVehicleId('all');
    setPlanId('all');
    performer.setValue('');
  };

  return {
    activeCount,
    reset,
    preset,
    custom,
    vehicleId,
    planId,
    performer: performer.value,
    range,
    sort,
    cut,
    query,
    handleSort,
    onPreset: setPreset,
    onCustom: setCustom,
    onVehicle: setVehicleId,
    onPlan: setPlanId,
    onPerformer: performer.setValue,
  };
}
