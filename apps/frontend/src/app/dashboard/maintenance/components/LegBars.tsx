import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { MaintenanceLeg, MaintenanceStatus } from '@/lib/api';
import { dueText } from '@/lib/dueText';
import { cn } from '@/lib/utils';

const BAR: Record<MaintenanceStatus, string> = {
  OK: 'bg-success',
  DUE_SOON: 'bg-warning',
  OVERDUE: 'bg-error',
};

const BASIS_KEY = {
  DISTANCE: 'maintenance.legDistance',
  ENGINE_HOURS: 'maintenance.legHours',
  TIME: 'maintenance.legTime',
} as const;

/**
 * One bar per clock the plan runs on: how far through the interval it is and
 * what is left. Capped at full — an overdue leg is past 1, and a bar cannot
 * be past its track.
 */
export function LegBars({ legs }: { legs: MaintenanceLeg[] }) {
  const { t } = useTranslation();
  if (legs.length === 0) {
    return <span className="text-muted-foreground text-xs">{t('maintenance.noInterval')}</span>;
  }
  return (
    <div className="flex min-w-40 flex-col gap-1.5">
      {legs.map((leg) => (
        <div key={leg.basis} className="flex flex-col gap-0.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">{t(BASIS_KEY[leg.basis])}</span>
            <span className="font-medium">{dueText(leg, t)}</span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={Math.round(Math.min(1, leg.progress) * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t(BASIS_KEY[leg.basis])}
          >
            <div
              className={cn('h-full rounded-full', BAR[leg.status])}
              style={{ width: `${Math.round(Math.min(1, Math.max(0, leg.progress)) * 100)}%` }}
            />
          </div>
          {!leg.hasReading || leg.readingBehindOrigin ? (
            <span className="flex items-center gap-1 text-warning text-[11px]">
              <TriangleAlert className="h-3 w-3 shrink-0" />
              {t(!leg.hasReading ? 'maintenance.noReading' : 'maintenance.behindOrigin')}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
