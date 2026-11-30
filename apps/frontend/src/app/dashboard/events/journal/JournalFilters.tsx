import { Car, Layers, Radio, Tag, X } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { DriverSelect } from '@/app/dashboard/components/DriverSelect';
import { GroupFilter } from '@/app/dashboard/components/GroupFilter';
import { useVehicleOptions } from '@/app/dashboard/components/useVehicleOptions';
import {
  Button,
  DateRangeField,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import { useIsNarrow } from '@/hooks/useMediaQuery';
import { SEVERITIES } from '@/lib/alertTone';
import type { JournalSource, Severity } from '@/lib/api';
import { toDateInputValue } from '@/lib/dates';
import { type JournalFilters as Filters, hasFilters, NO_FILTERS } from './journalState';
import { useJournalTypes } from './useJournalTypes';

/** Filters a screen fixes itself, and so does not offer. */
export type JournalFilterKey = 'vehicle' | 'group' | 'driver' | 'type' | 'period';

const SOURCES: JournalSource[] = ['activity', 'event', 'alert'];
/** A Select cannot hold an empty value, so "any" travels as this. */
const ANY = 'any';

interface JournalFiltersProps {
  filters: Filters;
  onChange: (filters: Filters) => void;
  hidden?: readonly JournalFilterKey[];
}

/** The journal's filter row: what, whose, how loud, still going on, when. */
export function JournalFilters({ filters, onChange, hidden = [] }: JournalFiltersProps) {
  const { t } = useTranslation();
  const isNarrow = useIsNarrow();
  const types = useJournalTypes();
  const vehicles = useVehicleOptions(filters.vehicleIds);
  const shows = (key: JournalFilterKey) => !hidden.includes(key);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });

  const typeOptions = useMemo(
    () =>
      types.options.map((option) => ({
        value: option.value,
        label: option.label,
        description:
          option.group === 'setup'
            ? t('journal.filters.eventSetup')
            : t('journal.filters.systemTypes'),
      })),
    [types.options, t]
  );
  const sourceOptions = SOURCES.map((value) => ({ value, label: t(`journal.source.${value}`) }));

  return (
    // A grid until the row is wide enough to hold the filters in two lines:
    // flex-wrap at a tablet's width left them in five ragged rows.
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:flex xl:flex-wrap xl:items-center">
      {shows('vehicle') && (
        <MultiSelectCombobox
          options={vehicles.options}
          value={filters.vehicleIds}
          onChange={(vehicleIds) => set({ vehicleIds })}
          onSearch={vehicles.search.setValue}
          searchValue={vehicles.search.value}
          placeholder={t('common.allVehicles')}
          allSelectedLabel={t('common.allVehicles')}
          icon={<Car className="size-4 text-muted-foreground" />}
          isLoading={vehicles.isLoading}
          className="min-w-0 xl:min-w-[180px]"
        />
      )}
      {shows('type') && (
        <MultiSelectCombobox
          options={typeOptions}
          value={filters.types}
          onChange={(next) => set({ types: next })}
          placeholder={t('journal.filters.allTypes')}
          allSelectedLabel={t('journal.filters.allTypes')}
          icon={<Tag className="size-4 text-muted-foreground" />}
          showSelectAll={false}
          className="min-w-0 xl:min-w-[160px]"
        />
      )}
      <MultiSelectCombobox
        options={sourceOptions}
        value={filters.sources}
        onChange={(next) => set({ sources: next as JournalSource[] })}
        placeholder={t('journal.filters.allSources')}
        allSelectedLabel={t('journal.filters.allSources')}
        icon={<Layers className="size-4 text-muted-foreground" />}
        showSelectAll={false}
        className="min-w-0 xl:min-w-[150px]"
      />
      {shows('group') && (
        <GroupFilter
          isFullWidth
          className="xl:w-auto"
          value={filters.groupId ?? 'all'}
          onChange={(group) => set({ groupId: group === 'all' ? null : group })}
        />
      )}
      {shows('driver') && (
        <DriverSelect
          value={filters.driverId}
          onChange={(driverId) => set({ driverId })}
          className="min-w-0 xl:min-w-[180px]"
        />
      )}
      <Select
        value={filters.severity ?? ANY}
        onValueChange={(next) => set({ severity: next === ANY ? null : (next as Severity) })}
      >
        <SelectTrigger className="min-w-0 xl:w-44" aria-label={t('journal.filters.severity')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>{t('journal.filters.anySeverity')}</SelectItem>
          {SEVERITIES.map((code) => (
            <SelectItem key={code} value={code}>
              {t(`alerts.severity.${code}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant={filters.active ? 'secondary' : 'outline'}
        aria-pressed={filters.active}
        onClick={() => set({ active: !filters.active })}
        className="min-h-11 sm:min-h-9"
      >
        <Radio className={filters.active ? 'size-4 text-success' : 'size-4'} />
        {t('journal.filters.activeNow')}
      </Button>
      {shows('period') && (
        <DateRangeField
          className="col-span-2 w-full xl:w-[280px]"
          aria-label={t('journal.filters.period')}
          max={toDateInputValue(new Date())}
          value={{ from: filters.from ?? '', to: filters.to ?? '' }}
          onChange={(range) => set({ from: range.from || null, to: range.to || null })}
        />
      )}
      {/* On a phone the sheet has its own Reset. */}
      {!isNarrow && hasFilters(filters) && (
        <Button variant="ghost" onClick={() => onChange(NO_FILTERS)}>
          <X className="size-4" />
          {t('journal.filters.clear')}
        </Button>
      )}
    </div>
  );
}
