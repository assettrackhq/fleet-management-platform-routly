import { Link } from '@tanstack/react-router';
import { ArrowRight, Droplet, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { RelatedChip } from '@/components/records';
import { Badge, Card, EmptyState } from '@/components/ui';
import type { FuelEventRow } from '@/lib/api';
import { WHOLE } from '@/lib/constants';
import { formatTimeAgo } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import { cn } from '@/lib/utils';

interface FuelRecentEventsProps {
  events: FuelEventRow[];
}

/** The latest fills and drains, with drains marked — the full list is one click away. */
export function FuelRecentEvents({ events }: FuelRecentEventsProps) {
  const { t } = useTranslation();

  return (
    <Card className="p-6 gap-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-foreground">{t('fuel.recentEvents')}</h3>
        <Link
          to="/dashboard/fuel"
          className="inline-flex min-h-11 items-center gap-1 text-sm text-primary hover:underline"
        >
          {t('fuel.viewAll')}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      {events.length === 0 ? (
        <EmptyState title={t('fuel.noEvents')} className="py-8" />
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
          {events.map((event) => {
            const isDrain = event.type === 'FUEL_DRAIN';
            const isSudden = isDrain && event.data.drainType === 'sudden';
            const Icon = isDrain ? TriangleAlert : Droplet;
            return (
              <li key={event.id} className="flex items-center gap-3 py-2.5">
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-md',
                    isDrain ? 'bg-error/12 text-error' : 'bg-info/12 text-info'
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <RelatedChip type="vehicle" id={event.vehicleId} label={event.vehicleName} />
                  <p className="text-xs text-muted-foreground">
                    {isDrain ? t('fuel.drain') : t('fuel.fill')}
                    {event.driverName ? ` · ${event.driverName}` : ''}
                    {' · '}
                    {formatTimeAgo(event.timestamp)}
                  </p>
                </div>
                {isSudden && <Badge variant="destructive">{t('fuel.sudden')}</Badge>}
                {event.volume !== null && event.volume !== undefined && (
                  <span
                    className={cn(
                      'shrink-0 text-sm font-medium tabular-nums',
                      isDrain ? 'text-error' : 'text-foreground'
                    )}
                  >
                    {isDrain ? '−' : '+'}
                    {formatNumber(Math.abs(event.volume), WHOLE)} {t('format.units.l')}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
