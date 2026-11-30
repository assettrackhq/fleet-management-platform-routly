import { useTranslation } from 'react-i18next';
import { DateField, SegmentedControl } from '@/components/ui';
import { toDateInputValue } from '@/lib/dates';

interface DayPickerProps {
  /** `YYYY-MM-DD`. */
  day: string;
  onChange: (day: string) => void;
}

/** Today, yesterday, or any day before: the category's day, not the Live list's. */
export function DayPicker({ day, onChange }: DayPickerProps) {
  const { t } = useTranslation();
  const now = new Date();
  const today = toDateInputValue(now);
  now.setDate(now.getDate() - 1);
  const yesterday = toDateInputValue(now);
  const preset = day === today ? 'today' : day === yesterday ? 'yesterday' : undefined;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SegmentedControl
        options={[
          { value: 'today', label: t('common.today') },
          { value: 'yesterday', label: t('common.yesterday') },
        ]}
        value={preset}
        onChange={(next) => onChange(next === 'today' ? today : yesterday)}
        stretch={false}
        aria-label={t('drilldown.pickDay')}
      />
      <DateField
        value={day}
        onChange={(next) => next && onChange(next)}
        max={today}
        className="w-40"
      />
    </div>
  );
}
