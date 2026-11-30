import { useTranslation } from 'react-i18next';
import { DateRangeField, SegmentedControl } from '@/components/ui';
import {
  type DayRange,
  PERIOD_PRESETS,
  type PeriodPreset,
  presetOf,
  presetRange,
} from '@/components/vehicle/period';

interface PeriodPickerProps {
  value: DayRange;
  onChange: (range: DayRange) => void;
}

const LABEL_KEY = {
  today: 'common.today',
  week: 'common.last7Days',
  month: 'common.last30Days',
} as const satisfies Record<PeriodPreset, string>;

/**
 * The page's period (spec V5): the three common answers as chips, and the
 * product's own date-range field for anything else. No chip is lit for a
 * custom range, which is how the reader knows it is one.
 *
 * The chips and the field read as one control: the group as a whole wraps
 * under the tabs first, and only a row too narrow for both (a phone, a tablet
 * with the sidebar open) breaks them apart rather than squeezing the field.
 */
export function PeriodPicker({ value, onChange }: PeriodPickerProps) {
  const { t } = useTranslation();
  const options = PERIOD_PRESETS.map((preset) => ({
    value: preset,
    label: t(LABEL_KEY[preset]),
  }));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SegmentedControl
        options={options}
        value={presetOf(value)}
        onChange={(preset) => onChange(presetRange(preset))}
        stretch={false}
        className="shrink-0"
        aria-label={t('vehiclePage.period')}
      />
      <DateRangeField
        value={value}
        onChange={onChange}
        className="w-60 shrink-0"
        aria-label={t('vehiclePage.customPeriod')}
      />
    </div>
  );
}
