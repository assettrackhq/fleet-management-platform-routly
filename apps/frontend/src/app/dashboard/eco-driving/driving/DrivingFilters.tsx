import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  DateRangeField,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import { useDrivers, useDrivingCriteria, useVehicles } from '@/hooks';
import { formatList } from '@/lib/urlState';
import { cn } from '@/lib/utils';
import { SEVERITIES, severityLabelKey } from '@/lib/violationFormat';
import { boardKindOf } from './boardLayouts';
import {
  type DrivingSearch,
  objectsParamsOf,
  scopeOf,
  violationsParamsOf,
  violationsPatchToSearch,
} from './drivingSearch';

interface DrivingFiltersProps {
  search: DrivingSearch;
  onChange: (patch: Partial<DrivingSearch>) => void;
}

const LABEL = 'text-xs text-muted-foreground';

// Six columns from xl, the fuel overview's grid. Seven narrow ones crushed
// "Any severity" onto two lines, so the violations fields wrap to a second
// row instead; the other tabs widen a cell or two so their row ends flush.
const SCOPE_CELL = { objects: '', violations: '', efficiency: 'xl:col-span-2' } as const;

/**
 * The page's filters, in the fuel overview's card: the period and the scope
 * every tab shares, then the active tab's own — the criteria the ranking is
 * scored with, or the violation log's criterion, severity and magnitude.
 */
export function DrivingFilters({ search, onChange }: DrivingFiltersProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const kind = boardKindOf(search.tab);
  const scope = scopeOf(search);
  const { data: vehiclesData } = useVehicles({ limit: 100 });
  const { data: driversData } = useDrivers({ limit: 100 });
  const criteria = useDrivingCriteria(scope);

  const vehicleOptions = useMemo(
    () => (vehiclesData?.data ?? []).map((v) => ({ value: v.id, label: v.name })),
    [vehiclesData?.data]
  );
  const driverOptions = useMemo(
    () => (driversData?.data ?? []).map((d) => ({ value: d.id, label: d.name })),
    [driversData?.data]
  );
  const criterionOptions = useMemo(
    () => (criteria.data ?? []).map((c) => ({ value: c.slug, label: c.name })),
    [criteria.data]
  );

  const violations = violationsParamsOf(search);
  const criteriaCell = (value: string[], set: (next: string[]) => void, className = '') => (
    <div className={cn('min-w-0', className)}>
      <span className={LABEL} id={`${fieldId}-criteria`}>
        {t('driving.criteria')}
      </span>
      <MultiSelectCombobox
        className="mt-1"
        options={criterionOptions}
        value={value}
        onChange={set}
        placeholder={t('driving.allCriteria')}
        allSelectedLabel={t('driving.allCriteria')}
      />
    </div>
  );

  return (
    <Card className="grid grid-cols-2 gap-3 p-4 md:grid-cols-4 xl:grid-cols-6">
      <div className="col-span-2 min-w-0">
        <label className={LABEL} htmlFor={`${fieldId}-range`}>
          {t('common.dateRange')}
        </label>
        <DateRangeField
          id={`${fieldId}-range`}
          className="mt-1 w-full"
          value={{ from: scope.from, to: scope.to }}
          onChange={(range) => onChange(range)}
        />
      </div>
      <div className={cn('min-w-0', SCOPE_CELL[kind])}>
        <span className={LABEL}>{t('common.vehicles')}</span>
        <MultiSelectCombobox
          className="mt-1"
          options={vehicleOptions}
          value={scope.vehicleIds}
          onChange={(ids) => onChange({ vehicleIds: formatList(ids) })}
          placeholder={t('common.allVehicles')}
        />
      </div>
      <div className={cn('min-w-0', SCOPE_CELL[kind])}>
        <span className={LABEL}>{t('common.drivers')}</span>
        <MultiSelectCombobox
          className="mt-1"
          options={driverOptions}
          value={scope.driverIds}
          onChange={(ids) => onChange({ driverIds: formatList(ids) })}
          placeholder={t('common.allDrivers')}
        />
      </div>

      {kind === 'objects'
        ? criteriaCell(
            objectsParamsOf(search).criteria,
            (next) => onChange({ criteria: formatList(next) }),
            'xl:col-span-2'
          )
        : null}

      {kind === 'violations' ? (
        <>
          {criteriaCell(violations.criteria, (next) =>
            onChange(violationsPatchToSearch({ criteria: next }))
          )}
          <div className="min-w-0">
            <label className={LABEL} htmlFor={`${fieldId}-severity`}>
              {t('driving.severity')}
            </label>
            <Select
              value={violations.severity[0] ?? 'all'}
              onValueChange={(next) =>
                onChange(violationsPatchToSearch({ severity: next === 'all' ? [] : [next] }))
              }
            >
              <SelectTrigger
                id={`${fieldId}-severity`}
                className="mt-1 whitespace-nowrap [&>span]:truncate"
              >
                <SelectValue placeholder={t('driving.allSeverities')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('driving.allSeverities')}</SelectItem>
                {SEVERITIES.map((severity) => (
                  <SelectItem key={severity} value={severity}>
                    {t(severityLabelKey(severity))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0">
            <label className={LABEL} htmlFor={`${fieldId}-min`}>
              {t('driving.minValue')}
            </label>
            <Input
              id={`${fieldId}-min`}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              className="mt-1 tabular-nums"
              value={violations.minValue ?? ''}
              onChange={(e) =>
                onChange(
                  violationsPatchToSearch({
                    minValue: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                )
              }
            />
          </div>
        </>
      ) : null}
    </Card>
  );
}
