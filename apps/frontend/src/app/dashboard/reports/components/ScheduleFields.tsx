import { useTranslation } from 'react-i18next';
import { Select } from '@/app/dashboard/components/Select';
import { Input, Label } from '@/components/ui';
import { useLocalisedOptions } from '@/hooks/useLocalisedOptions';
import type { Frequency, ScheduleValue } from './schedule';

/**
 * Choosing when a report arrives.
 *
 * A frequency and a time rather than a cron box: a fleet manager should not
 * have to know what `0 6 * * 1` means, and the three shapes offered here are
 * the three the runner can honour.
 */

const WEEKDAYS = [
  { value: '1', labelKey: 'reports.monday' },
  { value: '2', labelKey: 'reports.tuesday' },
  { value: '3', labelKey: 'reports.wednesday' },
  { value: '4', labelKey: 'reports.thursday' },
  { value: '5', labelKey: 'reports.friday' },
  { value: '6', labelKey: 'reports.saturday' },
  { value: '7', labelKey: 'reports.sunday' },
] as const;

const FREQUENCIES = [
  { value: 'off', labelKey: 'reports.doNotSend' },
  { value: 'daily', labelKey: 'reports.everyDay' },
  { value: 'weekly', labelKey: 'reports.everyWeek' },
  { value: 'monthly', labelKey: 'reports.everyMonth' },
] as const;

// The scheduler clamps missing days to the end of the month.
const DAYS = Array.from({ length: 31 }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1),
}));

interface ScheduleFieldsProps {
  value: ScheduleValue;
  onChange: (value: ScheduleValue) => void;
}

export function ScheduleFields({ value, onChange }: ScheduleFieldsProps) {
  const { t } = useTranslation();
  const localise = useLocalisedOptions();
  const set = (patch: Partial<ScheduleValue>) => onChange({ ...value, ...patch });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="report-frequency">{t('reports.send')}</Label>
        <Select
          id="report-frequency"
          className="w-full"
          value={value.frequency}
          onChange={(next) => set({ frequency: next as Frequency })}
          options={localise(FREQUENCIES)}
        />
      </div>

      {value.frequency !== 'off' && (
        <div className="space-y-1.5">
          <Label htmlFor="report-time">{t('reports.localTime')}</Label>
          <Input
            id="report-time"
            type="time"
            value={value.time}
            onChange={(e) => set({ time: e.target.value })}
          />
        </div>
      )}

      {value.frequency === 'weekly' && (
        <div className="space-y-1.5">
          <Label htmlFor="report-weekday">{t('reports.onWeekday')}</Label>
          <Select
            id="report-weekday"
            value={String(value.weekday)}
            onChange={(next) => set({ weekday: Number(next) })}
            options={localise(WEEKDAYS)}
          />
        </div>
      )}

      {value.frequency === 'monthly' && (
        <div className="space-y-1.5">
          <Label htmlFor="report-day">{t('reports.onDay')}</Label>
          <Select
            id="report-day"
            value={String(value.day)}
            onChange={(next) => set({ day: Number(next) })}
            options={DAYS}
          />
        </div>
      )}
    </div>
  );
}
