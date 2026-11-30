import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState, SearchInput } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import type { VehicleState } from '@/lib/api';
import { formatTimeAgo, localizeUnit } from '@/lib/formatters';
import { sensorLabel } from '@/lib/sensorLabels';
import { cn } from '@/lib/utils';
import { formatReading, isStale, matches } from './reading';
import { SectionCard } from './SectionCard';

interface SensorsNowProps {
  state: VehicleState | undefined;
  isLoading: boolean;
}

/**
 * Every named sensor as it stands: the product's channels and the ones the
 * sensor mapping defines. A value the tracker has stopped refreshing is
 * greyed rather than hidden — the last known level still answers something.
 */
export function SensorsNow({ state, isLoading }: SensorsNowProps) {
  const { t } = useTranslation();
  const now = new Date(useNow());
  const [query, setQuery] = useState('');

  const rows = useMemo(
    () =>
      (state?.sensors ?? [])
        .map((sensor) => ({ sensor, label: sensorLabel(t, sensor.key) }))
        .filter(({ sensor, label }) => matches(query, label, sensor.key, sensor.source))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [state, query, t]
  );

  return (
    <SectionCard
      title={t('vehiclePage.data.sensors')}
      actions={
        <SearchInput
          value={query}
          onValueChange={setQuery}
          placeholder={t('vehiclePage.data.search')}
        />
      }
    >
      {rows.length === 0 ? (
        <EmptyState
          title={
            isLoading
              ? t('common.loading')
              : t(query ? 'vehiclePage.data.noMatch' : 'vehiclePage.data.empty')
          }
        />
      ) : (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="px-3 py-2 font-medium">{t('vehiclePage.data.name')}</th>
              <th className="px-3 py-2 text-right font-medium">{t('vehiclePage.data.value')}</th>
              <th className="px-3 py-2 font-medium max-sm:hidden">{t('vehiclePage.data.unit')}</th>
              <th className="px-3 py-2 font-medium">{t('vehiclePage.data.updated')}</th>
              <th className="px-3 py-2 font-medium max-md:hidden">
                {t('vehiclePage.data.source')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map(({ sensor, label }) => {
              const stale = isStale(sensor.updatedAt, state?.lastSeen ?? null);
              return (
                <tr key={sensor.key} className={cn(stale && 'text-muted-foreground')}>
                  <td className="px-3 py-2">{label}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatReading(t, sensor.value)}
                  </td>
                  <td className="px-3 py-2 max-sm:hidden">
                    {sensor.unit ? localizeUnit(sensor.unit) : ''}
                  </td>
                  <td
                    className="px-3 py-2 text-xs"
                    title={stale ? t('vehiclePage.data.stale') : undefined}
                  >
                    {sensor.updatedAt ? formatTimeAgo(sensor.updatedAt, now) : '—'}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-muted-foreground max-md:hidden">
                    {sensor.source ?? ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </SectionCard>
  );
}
