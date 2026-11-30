import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@routly/ui';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui';
import { METRIC_CATEGORIES, METRICS } from '../../constants';
import type { MetricKey } from '../../types';

interface MetricSelectorProps {
  label: string;
  value: MetricKey | undefined;
  onChange: (value: MetricKey | undefined) => void;
  optional?: boolean;
}

export function MetricSelector({ label, value, onChange, optional }: MetricSelectorProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  return (
    <div>
      <Label htmlFor={`${fieldId}-metric`}>{label}</Label>
      <Select
        value={value ?? (optional ? '__none__' : undefined)}
        onValueChange={(v) => {
          if (v === '__none__') {
            onChange(undefined);
            return;
          }
          onChange(v as MetricKey);
        }}
      >
        <SelectTrigger id={`${fieldId}-metric`} className="mt-1.5">
          <SelectValue placeholder={t('kpiBuilder.selectMetric')} />
        </SelectTrigger>
        <SelectContent side="bottom" sideOffset={4} className="max-h-[280px] overflow-y-auto">
          {optional && <SelectItem value="__none__">{t('common.none')}</SelectItem>}
          {METRIC_CATEGORIES.map((cat) => {
            const catMetrics = METRICS.filter((m) => m.category === cat.key);
            return catMetrics.map((m) => (
              <SelectItem key={m.key} value={m.key}>
                {t(cat.labelKey)} &rsaquo; {t(m.labelKey)}
              </SelectItem>
            ));
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
