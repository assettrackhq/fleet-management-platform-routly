import { CalendarCheck2, CircleCheck, Clock3, ListChecks, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RelatedChip } from '@/components/records';
import { Badge, Button, Card, CardHeader, CardTitle, EmptyState } from '@/components/ui';
import type { MaintenancePlanView, MaintenanceStatus, MaintenanceSummary } from '@/lib/api';
import { dueText } from '@/lib/dueText';
import { formatNumber } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { MaintenanceError } from './MaintenanceError';
import { RecentRecords } from './RecentRecords';

type SummaryFilter = 'ALL' | MaintenanceStatus;

interface SummaryTabProps {
  summary?: MaintenanceSummary;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onSelect: (filter: SummaryFilter) => void;
  onComplete: (plan: MaintenancePlanView) => void;
  onOpenJournal: () => void;
}

/**
 * The overview: four tiles into the intervals, the plans that cannot wait,
 * and the latest journal rows. The tiles point at the Intervals tab with the
 * matching filter — a counter that leads nowhere is decoration.
 */
export function SummaryTab({
  summary,
  isLoading,
  isError,
  onRetry,
  onSelect,
  onComplete,
  onOpenJournal,
}: SummaryTabProps) {
  const { t } = useTranslation();
  if (isError) return <MaintenanceError onRetry={onRetry} />;
  const counters = summary?.counters ?? { total: 0, ok: 0, dueSoon: 0, overdue: 0 };

  const tiles = [
    {
      key: 'ALL' as const,
      label: t('maintenance.total'),
      value: counters.total,
      icon: ListChecks,
      tone: '',
    },
    {
      key: 'OK' as const,
      label: t('maintenance.okCount'),
      value: counters.ok,
      icon: CircleCheck,
      tone: 'text-success',
    },
    {
      key: 'DUE_SOON' as const,
      label: t('maintenance.dueSoonCount'),
      value: counters.dueSoon,
      icon: Clock3,
      tone: 'text-warning',
    },
    {
      key: 'OVERDUE' as const,
      label: t('maintenance.overdueCount'),
      value: counters.overdue,
      icon: TriangleAlert,
      tone: 'text-error',
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {tiles.map((tile) => (
          <button
            key={tile.key}
            type="button"
            onClick={() => onSelect(tile.key)}
            className="flex min-h-[44px] items-center gap-3 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary"
          >
            <tile.icon className={cn('h-5 w-5 shrink-0', tile.tone)} />
            <span className="min-w-0">
              <span className="block truncate text-muted-foreground text-xs">{tile.label}</span>
              <span className="block font-semibold text-lg leading-tight">
                {isLoading ? '—' : formatNumber(tile.value)}
              </span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Card className="gap-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <TriangleAlert className="h-4 w-4 text-warning" />
              {t('maintenance.attentionTitle')}
            </CardTitle>
          </CardHeader>
          {(summary?.attention ?? []).length === 0 ? (
            <EmptyState title={t('maintenance.attentionEmpty')} />
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {(summary?.attention ?? []).map((plan) => (
                <li key={plan.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-sm">{plan.name}</p>
                    <RelatedChip
                      type="vehicle"
                      id={plan.vehicleId}
                      label={plan.vehicle.name || plan.vehicle.plateNumber}
                    />
                    <div
                      className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-valuenow={Math.round(Math.min(1, plan.leading?.progress ?? 0) * 100)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={cn(
                          'h-full rounded-full',
                          plan.status === 'OVERDUE' ? 'bg-error' : 'bg-warning'
                        )}
                        style={{
                          width: `${Math.round(Math.min(1, Math.max(0, plan.leading?.progress ?? 0)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <Badge
                    variant="secondary"
                    className={cn(
                      plan.status === 'OVERDUE'
                        ? 'bg-error/12 text-error'
                        : 'bg-warning/12 text-warning'
                    )}
                  >
                    {dueText(plan.leading, t)}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-[44px] shrink-0"
                    onClick={() => onComplete(plan)}
                  >
                    <CalendarCheck2 className="h-4 w-4" />
                    {t('maintenance.complete')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <RecentRecords records={summary?.recent ?? []} onOpenJournal={onOpenJournal} />
      </div>
    </div>
  );
}
