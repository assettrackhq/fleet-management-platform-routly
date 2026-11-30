import { useMemo } from 'react';
import { Card } from '@/components/ui';
import i18n from '@/i18n';
import { formatCount, formatQuantity } from '@/lib/format';
import { Text, View } from '@/tw';
import type { ReportRow } from '@/types';

/**
 * A generated report, laid out for a phone.
 *
 * Not a table. A report's columns are as wide as a desk and there are usually
 * six of them; squeezed into 390 points the name column — the one that says
 * which vehicle a row is about — collapses to "Me…" while four numbers share
 * the rest. Reading the numbers without knowing whose they are is worse than
 * not showing them.
 *
 * So each row is a heading and a line of labelled figures underneath, which
 * wraps instead of truncating and puts the name first at full width. The
 * complete set of columns still goes out with the CSV.
 */

const MAX_ROWS = 50;
const MAX_FIGURES = 4;

/** `totalDistance` becomes `Total distance`, which is what the web column reads. */
function humanise(key: string): string {
  const spaced = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

/**
 * A report's columns are whatever the server grouped by, so nothing here knows
 * whether a figure is a count or a measurement. A whole number is treated as a
 * count — "Trip count 14.0" is wrong in a way that "Distance 1,496" is not.
 */
function present(value: unknown): string {
  if (value === null || value === undefined) return i18n.t('common.notAvailable');
  if (typeof value !== 'number') return String(value);
  return Number.isInteger(value) ? formatCount(value) : formatQuantity(value);
}

export function ReportTable({ rows }: { rows: ReportRow[] }) {
  const columns = useMemo(() => {
    const seen: string[] = [];
    for (const row of rows) {
      for (const key of Object.keys(row)) if (!seen.includes(key)) seen.push(key);
    }
    // `id` is a join key and `name` is already the heading.
    return seen.filter((key) => key !== 'id' && key !== 'name').slice(0, MAX_FIGURES);
  }, [rows]);

  const shown = rows.slice(0, MAX_ROWS);

  if (shown.length === 0) {
    return (
      <Card className="mb-4 items-center py-8">
        <Text className="text-callout text-surface-500 dark:text-surface-400">
          {i18n.t('reports.noRows')}
        </Text>
      </Card>
    );
  }

  return (
    <Card className="mb-4 overflow-hidden p-0">
      {shown.map((row, index) => (
        <View
          key={String(row.id ?? index)}
          className={`px-4 py-3 ${
            index === shown.length - 1 ? '' : 'border-b border-surface-200 dark:border-surface-750'
          }`}
        >
          <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
            {String(row.name ?? i18n.t('common.notAvailable'))}
          </Text>

          <View className="mt-1 flex-row flex-wrap">
            {columns.map((column, position) => (
              <View key={column} className="flex-row">
                {position > 0 && (
                  <Text className="px-1.5 text-footnote text-surface-400 dark:text-surface-600">
                    ·
                  </Text>
                )}
                <Text className="text-footnote text-surface-500 dark:text-surface-400">
                  {humanise(column)}{' '}
                  <Text className="font-semibold text-surface-700 dark:text-surface-300">
                    {present(row[column])}
                  </Text>
                </Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </Card>
  );
}

export { MAX_ROWS as REPORT_TABLE_MAX_ROWS };
