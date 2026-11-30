import { useTranslation } from 'react-i18next';
import type { ReportType } from '../types';

interface ReportTypeSelectorProps {
  value: ReportType;
  onChange: (value: ReportType) => void;
}

const reportTypes = [
  {
    value: 'OBJECTS' as ReportType,
    labelKey: 'reports.pivot',
    descriptionKey: 'reports.pivotHint',
  },
  {
    value: 'EVENTS' as ReportType,
    labelKey: 'reports.eventList',
    descriptionKey: 'reports.eventListHint',
  },
  {
    value: 'DRIVING_SCORE' as ReportType,
    labelKey: 'reports.drivingScore',
    descriptionKey: 'reports.drivingScoreHint',
  },
  {
    value: 'VIOLATIONS' as ReportType,
    labelKey: 'reports.violationsReport',
    descriptionKey: 'reports.violationsHint',
  },
  {
    value: 'MAINTENANCE' as ReportType,
    labelKey: 'reports.maintenanceReport',
    descriptionKey: 'reports.maintenanceReportHint',
  },
] as const;

export function ReportTypeSelector({ value, onChange }: ReportTypeSelectorProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-foreground">{t('reports.reportType')}</h3>
      <div className="space-y-3">
        {reportTypes.map((type) => (
          <label
            key={type.value}
            className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
              value === type.value
                ? 'border-accent bg-accent/5'
                : 'border-border hover:bg-secondary/50'
            }`}
          >
            <input
              type="radio"
              name="reportType"
              value={type.value}
              checked={value === type.value}
              onChange={() => onChange(type.value)}
              className="mt-1 size-4 shrink-0 accent-accent"
            />
            <div>
              <p className="font-medium text-foreground">{t(type.labelKey)}</p>
              <p className="text-sm text-muted-foreground">{t(type.descriptionKey)}</p>
            </div>
          </label>
        ))}
      </div>
    </div>
  );
}
