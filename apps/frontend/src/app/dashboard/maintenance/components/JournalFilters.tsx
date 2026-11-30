import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Input,
  Label,
  SearchInput,
  SegmentedControl,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { useVehicles } from '@/hooks';
import type { MaintenancePlanView } from '@/lib/api';

export type JournalPreset = '7' | '30' | '90' | '365' | 'custom';

interface JournalFiltersProps {
  preset: JournalPreset;
  onPreset: (preset: JournalPreset) => void;
  custom: { from: string; to: string };
  onCustom: (custom: { from: string; to: string }) => void;
  vehicleId: string;
  /** Omitted when the journal is pinned to one vehicle: no picker then. */
  onVehicle?: (vehicleId: string) => void;
  planId: string;
  onPlan: (planId: string) => void;
  plans: MaintenancePlanView[];
  /** The search, at the end of the wrapping row where the bar shows filters inline. */
  search?: ReactNode;
}

/**
 * What the journal shows: a period preset (or two dates) and the
 * vehicle/plan/performer cuts, with the table's own controls at the end of
 * the same row so the toolbar is one line at desktop width and wraps below it.
 * The search wraps with them, inside this row: beside the bar's filter box it
 * would take the width the period toggle needs.
 * Every change restarts at the first page — the
 * query key carries the offset, so staying put would show page three of a
 * one-page result.
 */
export function JournalFilters({
  preset,
  onPreset,
  custom,
  onCustom,
  vehicleId,
  onVehicle,
  planId,
  onPlan,
  plans,
  search,
}: JournalFiltersProps) {
  const { t } = useTranslation();
  const { data: vehicles } = useVehicles({ limit: 200 }, { enabled: !!onVehicle });

  const presets = [
    { value: '7' as const, label: t('maintenance.last7') },
    { value: '30' as const, label: t('maintenance.last30') },
    { value: '90' as const, label: t('maintenance.last90') },
    { value: '365' as const, label: t('maintenance.last365') },
    { value: 'custom' as const, label: t('maintenance.custom') },
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          options={presets}
          value={preset}
          onChange={onPreset}
          stretch={false}
          aria-label={t('maintenance.period')}
          className="max-w-full overflow-x-auto"
        />
        {onVehicle && (
          <Select value={vehicleId} onValueChange={onVehicle}>
            <SelectTrigger className="min-h-[44px] w-full sm:w-40">
              <SelectValue placeholder={t('maintenance.allVehicles')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('maintenance.allVehicles')}</SelectItem>
              {(vehicles?.data ?? []).map((vehicle) => (
                <SelectItem key={vehicle.id} value={vehicle.id}>
                  {vehicle.name || vehicle.plateNumber}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={planId} onValueChange={onPlan}>
          <SelectTrigger className="min-h-[44px] w-full sm:w-40">
            <SelectValue placeholder={t('maintenance.allPlans')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('maintenance.allPlans')}</SelectItem>
            {plans.map((plan) => (
              <SelectItem key={plan.id} value={plan.id}>
                {plan.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {search}
      </div>
      {preset === 'custom' && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex flex-col gap-1.5 sm:w-48">
            <Label htmlFor="journal-from">{t('maintenance.from')}</Label>
            <Input
              id="journal-from"
              type="date"
              className="min-h-[44px]"
              value={custom.from}
              onChange={(e) => onCustom({ ...custom, from: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:w-48">
            <Label htmlFor="journal-to">{t('maintenance.to')}</Label>
            <Input
              id="journal-to"
              type="date"
              className="min-h-[44px]"
              value={custom.to}
              onChange={(e) => onCustom({ ...custom, to: e.target.value })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface JournalSearchProps {
  value: string;
  onChange: (value: string) => void;
}

/** The performer search: beside the filters on a desktop, in the compact row on a phone. */
export function JournalSearch({ value, onChange }: JournalSearchProps) {
  const { t } = useTranslation();
  return (
    <SearchInput
      value={value}
      onValueChange={onChange}
      placeholder={t('maintenance.performerPlaceholder')}
      className="w-full sm:w-48"
    />
  );
}
