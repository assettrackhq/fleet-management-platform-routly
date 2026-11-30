import { useTranslation } from 'react-i18next';
import { Card, CardSkeletonList, didLoadFail, LoadFailed } from '@/components/ui';
import { useMaintenanceCosts } from '@/hooks';
import i18n from '@/i18n';
import { formatQuantity } from '@/lib/format';
import { Text, View } from '@/tw';
import type { MaintenanceCostRow } from '@/types';

/**
 * This month's spend, in one card.
 *
 * Deliberately not an analytics suite: the headline totals (records, spend,
 * parts/labour split) and the top vehicles by spend, for the current calendar
 * month. Money is never summed across currencies — the rows arrive keyed by
 * vehicle and currency, so the headline follows the highest-spending row's
 * currency and the top list keeps each row's own.
 */

/**
 * The whole calendar month, start to start of the next. Ending at "now" froze
 * the window at mount, so work logged afterwards fell outside "this month";
 * the month's own bounds include it and keep the query key stable all month.
 */
function monthWindow(now: Date): { from: string; to: string } {
  return {
    from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
    to: new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString(),
  };
}

function formatMoney(value: number, currency: string): string {
  return `${value.toLocaleString(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

function TopRow({ row }: { row: MaintenanceCostRow }) {
  const { t } = useTranslation();
  return (
    <View className="min-h-[56px] flex-row items-center justify-between gap-2 border-t border-surface-200 py-2 first:border-t-0 dark:border-surface-750">
      <View className="flex-1">
        <Text className="text-body text-surface-900 dark:text-surface-100" numberOfLines={1}>
          {row.name ?? row.vehicleId}
        </Text>
        <Text className="text-footnote text-surface-500 dark:text-surface-400">
          {t('maintenance.costs.records', { count: row.records })} ·{' '}
          {t('maintenance.km', { value: formatQuantity(row.distanceKm) })}
        </Text>
      </View>
      <Text className="text-body font-semibold tabular-nums text-surface-900 dark:text-surface-100">
        {formatMoney(row.costTotal, row.currency)}
      </Text>
    </View>
  );
}

export function MaintenanceCostCard() {
  const { t } = useTranslation();
  const costsQuery = useMaintenanceCosts(monthWindow(new Date()));

  if (costsQuery.isLoading) {
    return (
      <Card className="mb-4">
        <CardSkeletonList count={2} lines={2} />
      </Card>
    );
  }

  if (didLoadFail(costsQuery)) {
    return (
      <LoadFailed
        message={t('maintenance.costs.loadFailed')}
        onRetry={() => {
          void costsQuery.refetch();
        }}
      />
    );
  }

  const rows = costsQuery.data?.rows ?? [];
  if (rows.length === 0) {
    return (
      <Card className="mb-4">
        <Text className="mb-1 text-callout font-semibold text-surface-900 dark:text-surface-100">
          {t('maintenance.costs.title')}
        </Text>
        <Text className="text-subhead text-surface-500 dark:text-surface-400">
          {t('maintenance.costs.empty')}
        </Text>
      </Card>
    );
  }

  // The headline currency is the highest-spending row's; every other currency
  // keeps its own rows in the list below rather than being converted into it.
  const headlineCurrency = rows[0].currency;
  const headline = rows.filter((row) => row.currency === headlineCurrency);
  const sum = (pick: (row: MaintenanceCostRow) => number) =>
    Math.round(headline.reduce((total, row) => total + pick(row), 0) * 100) / 100;
  const records = headline.reduce((total, row) => total + row.records, 0);

  return (
    <Card className="mb-4">
      <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
        {t('maintenance.costs.title')}
      </Text>
      <Text className="mt-1 text-headline font-semibold tabular-nums text-surface-900 dark:text-surface-100">
        {formatMoney(
          sum((row) => row.costTotal),
          headlineCurrency
        )}
      </Text>
      <Text className="mt-0.5 text-footnote text-surface-500 dark:text-surface-400">
        {t('maintenance.costs.records', { count: records })} · {t('maintenance.costs.parts')}{' '}
        {formatMoney(
          sum((row) => row.costParts),
          headlineCurrency
        )}{' '}
        · {t('maintenance.costs.labour')}{' '}
        {formatMoney(
          sum((row) => row.costLabour),
          headlineCurrency
        )}
      </Text>

      <Text className="mb-1 mt-3 text-caption text-surface-500 dark:text-surface-400">
        {t('maintenance.costs.topVehicles')}
      </Text>
      {rows.slice(0, 4).map((row) => (
        <TopRow key={`${row.vehicleId}|${row.currency}`} row={row} />
      ))}
    </Card>
  );
}
