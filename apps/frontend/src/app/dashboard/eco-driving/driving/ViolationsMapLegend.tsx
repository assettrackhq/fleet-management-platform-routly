import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { SEVERITIES, severityLabelKey } from '@/lib/violationFormat';
import { severityDotClass } from './severityTone';

/** Laid over the map's corner: which pin colour is which severity. */
export function ViolationsMapLegend() {
  const { t } = useTranslation();
  return (
    <div className="absolute bottom-3 left-3 rounded-md border border-border bg-card px-3 py-2 text-xs text-foreground shadow-xs">
      <span className="font-medium">{t('driving.legend')}</span>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
        {SEVERITIES.map((name) => (
          <span key={name} className="inline-flex items-center gap-1 text-muted-foreground">
            <span className={cn('inline-block h-2.5 w-2.5 rounded-full', severityDotClass(name))} />
            {t(severityLabelKey(name))}
          </span>
        ))}
      </div>
    </div>
  );
}
