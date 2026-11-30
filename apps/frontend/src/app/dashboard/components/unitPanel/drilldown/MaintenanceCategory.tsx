import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { sectionsOf } from '@/components/maintenance/describeMaintenanceRecord';
import { RecordFields, recordHref } from '@/components/records';
import { Badge, Card } from '@/components/ui';
import { useMaintenancePlans, useMaintenanceRecords } from '@/hooks';
import { dueText, PLAN_STATUS_TONE } from '@/lib/dueText';
import { DATE_NUMERIC, formatDateTime } from '@/lib/locale';
import { cn } from '@/lib/utils';
import type { CategoryProps } from './types';

const RANK = { OVERDUE: 0, DUE_SOON: 1, OK: 2 } as const;

/**
 * What is due, worst first, and the latest work done. A record picked here
 * opens its fields in place — the journal panel's own — with the way to its
 * full page; the map stays on the unit.
 */
export function MaintenanceCategory({ vehicleId, item, onItem }: CategoryProps) {
  const { t } = useTranslation();
  const plans = useMaintenancePlans({ vehicleId });
  const records = useMaintenanceRecords({ vehicleId, limit: 10 });
  const upcoming = (plans.data ?? [])
    .filter((plan) => plan.isEnabled)
    .sort(
      (a, b) =>
        RANK[a.status] - RANK[b.status] ||
        (a.leading?.remaining ?? Infinity) - (b.leading?.remaining ?? Infinity)
    );
  const rows = records.data?.data ?? [];

  return (
    <div className="space-y-3 p-3">
      <Card className="gap-0 py-0">
        <h3 className="border-b border-border px-3 py-2 text-sm font-semibold text-foreground">
          {t('vehiclePage.maintenance.title')}
        </h3>
        {upcoming.length === 0 ? (
          <p className="px-3 py-3 text-sm text-muted-foreground">
            {plans.isLoading ? t('common.loading') : t('fleet.unitPanel.noMaintenance')}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {upcoming.map((plan) => (
              <li
                key={plan.id}
                className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
              >
                <span className="min-w-0 truncate text-foreground">{plan.name}</span>
                <Badge variant="secondary" className={PLAN_STATUS_TONE[plan.status]}>
                  {dueText(plan.leading, t)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="gap-0 py-0">
        <h3 className="border-b border-border px-3 py-2 text-sm font-semibold text-foreground">
          {t('maintenance.recentTitle')}
        </h3>
        {rows.length === 0 ? (
          <p className="px-3 py-3 text-sm text-muted-foreground">
            {records.isLoading ? t('common.loading') : t('maintenance.noRecordsYet')}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((record) => {
              const picked = record.id === item;
              const planLabel = record.planId
                ? ((plans.data ?? []).find((plan) => plan.id === record.planId)?.name ?? null)
                : t('maintenance.unplanned');
              return (
                <li key={record.id} className={cn(picked && 'bg-muted/50')}>
                  <button
                    type="button"
                    onClick={() => onItem(picked ? undefined : record.id)}
                    aria-pressed={picked}
                    className="flex min-h-11 w-full items-center gap-3 px-3 py-1.5 text-left text-sm transition-colors hover:bg-muted/60"
                  >
                    <span className="min-w-0 flex-1 truncate text-foreground">{record.name}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {formatDateTime(new Date(record.performedAt), DATE_NUMERIC)}
                    </span>
                  </button>
                  {picked && (
                    <div className="border-t border-border pb-2">
                      <RecordFields sections={sectionsOf(t, record, planLabel)} />
                      <Link
                        to={recordHref('maintenance', record.id) as never}
                        className="px-5 text-xs text-accent hover:underline"
                      >
                        {t('drilldown.maintenance.open')}
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
