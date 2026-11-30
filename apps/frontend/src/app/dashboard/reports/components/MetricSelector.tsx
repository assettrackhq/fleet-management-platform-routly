import { useTranslation } from 'react-i18next';
import { Button, Checkbox } from '@/components/ui';
import { localizeUnit } from '@/lib/formatters';
import { METRIC_COLUMNS } from '../catalog';
import type { MetricType } from '../types';

interface MetricSelectorProps {
  value: MetricType[];
  onChange: (value: MetricType[]) => void;
  /** A sensor statistic is already chosen, so an empty metric list is no error. */
  optional?: boolean;
}

export function MetricSelector({ value, onChange, optional }: MetricSelectorProps) {
  const { t } = useTranslation();
  const handleToggle = (metricId: MetricType) => {
    if (value.includes(metricId)) {
      onChange(value.filter((id) => id !== metricId));
    } else {
      onChange([...value, metricId]);
    }
  };

  const handleSelectAll = () => {
    onChange(METRIC_COLUMNS.map((m) => m.id));
  };

  const handleClearAll = () => {
    onChange([]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-foreground">{t('reports.metrics')}</h3>
        <div className="flex gap-2">
          <Button variant="link" type="button" onClick={handleSelectAll}>
            {t('reports.selectAll')}
          </Button>
          <span className="text-muted-foreground">|</span>
          <Button variant="link" type="button" onClick={handleClearAll}>
            {t('common.clear')}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2  gap-3">
        {METRIC_COLUMNS.map((metric) => (
          <label
            key={metric.id}
            className={`flex min-h-11 items-center gap-2 p-2 rounded-md border cursor-pointer transition-colors ${
              value.includes(metric.id)
                ? 'border-accent bg-accent/5'
                : 'border-border hover:bg-secondary/50'
            }`}
          >
            <Checkbox
              checked={value.includes(metric.id)}
              onChange={() => handleToggle(metric.id)}
            />
            <span className="text-foreground text-sm">{t(metric.labelKey)}</span>
            {metric.unit && (
              <span className="text-muted-foreground text-xs">({localizeUnit(metric.unit)})</span>
            )}
          </label>
        ))}
      </div>
      {value.length === 0 && !optional && (
        <p className="mt-3 text-sm text-destructive">{t('reports.needMetric')}</p>
      )}
    </div>
  );
}
