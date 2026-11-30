import { Car, Flag, Tag, X } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchDraft } from '@/app/dashboard/hooks/useSearchDraft';
import { Button, DateRangeField, SearchInput } from '@/components/ui';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import { useVehicles } from '@/hooks';
import { useIsNarrow } from '@/hooks/useMediaQuery';
import { SEVERITIES, SEVERITY_TONE } from '@/lib/alertTone';
import type { AlertsResponse } from '@/lib/api';
import { toDateInputValue } from '@/lib/dates';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { formatList, parseList } from '@/lib/urlState';
import { cn } from '@/lib/utils';
import type { AlertFilterValue } from './filters';
import { NO_FILTERS } from './filters';

interface AlertFiltersProps {
  value: AlertFilterValue;
  onChange: (next: Partial<AlertFilterValue>) => void;
  facets?: AlertsResponse['facets'];
}

/**
 * Narrowing the list the way a dispatcher asks about it: which vehicle, what
 * kind, how bad, when. The severity and type menus list only what this list
 * holds, with how many of each, so a menu never offers a choice that empties
 * the screen.
 */
export function AlertFilters({ value, onChange, facets }: AlertFiltersProps) {
  const { t } = useTranslation();
  const isNarrow = useIsNarrow();
  const typeLabel = useEventTypeLabel();
  const { data: vehiclesData, isLoading: isLoadingVehicles } = useVehicles({ limit: 100 });
  const today = toDateInputValue(new Date());

  // Typed into a box of its own and sent on a pause: the query is in the URL,
  // and a navigation per keystroke would re-run the list for every letter.
  const commitQuery = useCallback((q: string) => onChange({ q }), [onChange]);
  const [query, setQuery] = useSearchDraft(value.q, commitQuery);

  const severityOptions = useMemo(
    () =>
      SEVERITIES.filter(
        (severity) => facets?.severity[severity] || value.severity.includes(severity)
      ).map((severity) => ({
        value: severity,
        label: t(`alerts.severity.${severity}`),
        description: t('alerts.inList', { count: facets?.severity[severity] ?? 0 }),
        icon: <span className={cn('block size-2 rounded-full', SEVERITY_TONE[severity].dot)} />,
      })),
    [facets, value.severity, t]
  );

  const typeOptions = useMemo(
    () =>
      Object.entries(facets?.type ?? {})
        .sort(([, a], [, b]) => b - a)
        .map(([type, count]) => ({
          value: type,
          label: typeLabel(type),
          description: t('alerts.inList', { count }),
        })),
    [facets, typeLabel, t]
  );

  const vehicleOptions = useMemo(
    () =>
      (vehiclesData?.data ?? []).map((vehicle) => ({
        value: vehicle.id,
        label: vehicle.name,
        description: vehicle.plateNumber,
      })),
    [vehiclesData?.data]
  );

  // Only this panel's own fields: the page passes its whole URL state, tab included.
  const hasFilters = (Object.keys(NO_FILTERS) as (keyof AlertFilterValue)[]).some(
    (field) => value[field] !== ''
  );
  const list = (field: keyof AlertFilterValue) => parseList(value[field]);
  const setList = (field: keyof AlertFilterValue) => (next: string[]) =>
    onChange({ [field]: formatList(next) ?? '' });

  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:flex lg:flex-wrap lg:items-center">
      <SearchInput
        value={query}
        onValueChange={setQuery}
        placeholder={t('alerts.searchPlaceholder')}
        containerClassName="col-span-2 lg:min-w-48 lg:flex-1"
      />
      <MultiSelectCombobox
        options={severityOptions}
        value={list('severity')}
        onChange={setList('severity')}
        placeholder={t('alerts.anySeverity')}
        allSelectedLabel={t('alerts.anySeverity')}
        icon={<Flag className="size-4 text-muted-foreground" />}
        showSelectAll={false}
        maxDisplayItems={1}
        className="min-w-0 lg:w-44"
      />
      <MultiSelectCombobox
        options={typeOptions}
        value={list('type')}
        onChange={setList('type')}
        placeholder={t('common.allTypes')}
        allSelectedLabel={t('common.allTypes')}
        icon={<Tag className="size-4 text-muted-foreground" />}
        showSelectAll={false}
        maxDisplayItems={1}
        className="min-w-0 lg:w-48"
      />
      <MultiSelectCombobox
        options={vehicleOptions}
        value={list('vehicle')}
        onChange={setList('vehicle')}
        placeholder={t('common.allVehicles')}
        allSelectedLabel={t('common.allVehicles')}
        icon={<Car className="size-4 text-muted-foreground" />}
        isLoading={isLoadingVehicles}
        // A tick for every vehicle would put the whole fleet's ids in the link.
        showSelectAll={false}
        maxDisplayItems={1}
        className="min-w-0 lg:w-48"
      />
      <DateRangeField
        className="col-span-2 w-full md:col-span-1 lg:w-60"
        aria-label={t('alerts.period')}
        max={today}
        value={{ from: value.from, to: value.to }}
        onChange={(range) => onChange({ from: range.from ?? '', to: range.to ?? '' })}
      />
      {/* On a phone the sheet has its own Reset. */}
      {!isNarrow && hasFilters && (
        <Button variant="ghost" onClick={() => onChange(NO_FILTERS)}>
          <X className="size-4" />
          {t('common.clear')}
        </Button>
      )}
    </div>
  );
}
