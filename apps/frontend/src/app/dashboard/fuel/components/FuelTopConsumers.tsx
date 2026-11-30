import { Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState } from '@/components/ui';
import type { FuelOverviewRow } from '@/lib/api';
import { UP_TO_ONE_DECIMAL, WHOLE } from '@/lib/constants';
import { formatNumber } from '@/lib/locale';

const SHOWN = 7;

interface FuelTopConsumersProps {
  rows: FuelOverviewRow[];
}

/**
 * The vehicles that burnt the most, as bars against the heaviest.
 *
 * Ranked by litres rather than by efficiency: per hundred kilometres the list
 * would be the heavy tractors every time, which is their class talking rather
 * than anything to act on. The rate sits beside each bar so a van that has no
 * business near the top still stands out. Each row opens the vehicle's own
 * fuel page.
 */
export function FuelTopConsumers({ rows }: FuelTopConsumersProps) {
  const { t } = useTranslation();
  const top = useMemo(
    () =>
      rows
        .filter((row) => row.fuelConsumed > 0)
        .sort((a, b) => b.fuelConsumed - a.fuelConsumed)
        .slice(0, SHOWN),
    [rows]
  );
  const ceiling = top[0]?.fuelConsumed ?? 0;

  return (
    <Card className="p-6 gap-0">
      <h3 className="text-lg font-semibold text-foreground mb-4">{t('fuel.topConsumers')}</h3>
      {top.length === 0 ? (
        <EmptyState title={t('fuel.noData')} className="py-8" />
      ) : (
        <ol className="-mx-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
          {top.map((row) => (
            <li key={row.groupKey}>
              <Link
                to="/dashboard/fuel/vehicles/$id"
                params={{ id: row.vehicleId ?? row.groupKey }}
                className="block rounded-md px-2 py-1.5 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              >
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-foreground">{row.groupLabel}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {row.lPer100Km !== null &&
                      `${formatNumber(row.lPer100Km, UP_TO_ONE_DECIMAL)} ${t('format.units.lPer100km')} · `}
                    <span className="font-medium text-foreground">
                      {formatNumber(row.fuelConsumed, WHOLE)} {t('format.units.l')}
                    </span>
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-md bg-secondary">
                  <div
                    className="h-full rounded-md bg-accent"
                    style={{ width: `${ceiling > 0 ? (row.fuelConsumed / ceiling) * 100 : 0}%` }}
                  />
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
