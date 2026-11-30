import { useTranslation } from 'react-i18next';
import { Input, Label } from '@/components/ui';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import { useLocalisedOptions } from '@/hooks/useLocalisedOptions';
import { SEVERITIES, severityLabelKey } from '@/lib/violationFormat';

interface ViolationsFilterProps {
  severities: string[];
  onSeverities: (value: string[]) => void;
  minValue: number | undefined;
  onMinValue: (value: number | undefined) => void;
}

const SEVERITY_OPTIONS = SEVERITIES.map((value) => ({
  value,
  labelKey: severityLabelKey(value),
}));

/**
 * The violations tab's own filters, in the builder: without them the file
 * can never match the feed it claims to repeat.
 */
export function ViolationsFilter({
  severities,
  onSeverities,
  minValue,
  onMinValue,
}: ViolationsFilterProps) {
  const { t } = useTranslation();
  const localise = useLocalisedOptions();
  const options = localise(SEVERITY_OPTIONS).map((o) => ({ value: o.value, label: o.label }));

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-foreground">{t('reports.violationsFilter')}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <MultiSelectCombobox
          options={options}
          value={severities}
          onChange={onSeverities}
          placeholder={t('reports.severityAny')}
          emptyMessage={t('reports.severityNone')}
        />
        <div className="space-y-1.5">
          <Label htmlFor="report-min-value">{t('reports.minValue')}</Label>
          <Input
            id="report-min-value"
            type="number"
            min={0}
            inputMode="decimal"
            value={minValue ?? ''}
            onChange={(e) =>
              onMinValue(e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)))
            }
            placeholder={t('reports.minValuePlaceholder')}
          />
        </div>
      </div>
    </div>
  );
}
