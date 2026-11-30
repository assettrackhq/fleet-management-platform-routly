import { Copy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, EmptyState, SearchInput } from '@/components/ui';
import type { VehicleState } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime, formatNumber } from '@/lib/locale';
import { matches } from './reading';
import { SectionCard } from './SectionCard';

type Raw = NonNullable<VehicleState['raw']>;

/**
 * "Last message parameters": every key the tracker sent last time, the
 * stored columns and the raw parameters both, for someone mapping a sensor or
 * asking support why one reads zero. MANAGER and up; the API sends `raw` only
 * to them.
 */
export function RawParams({ raw }: { raw: Raw | null | undefined }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    if (!raw) return [];
    const entries = [
      ...Object.entries(raw.columns).map(([key, value]) => ({ key, value, column: true })),
      ...Object.entries(raw.params).map(([key, value]) => ({ key, value, column: false })),
    ];
    return entries
      .filter((row) => matches(query, row.key))
      .sort((a, b) => a.key.localeCompare(b.key));
  }, [raw, query]);

  const copy = async () => {
    if (!raw) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(raw, null, 2));
      toast.success(t('vehiclePage.data.copied'));
    } catch {
      toast.error(t('vehiclePage.data.copyFailed'));
    }
  };

  return (
    <SectionCard
      title={t('vehiclePage.data.raw')}
      scroll
      actions={
        <>
          {raw ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatDateTime(new Date(raw.timestamp), DATETIME_SECONDS)}
            </span>
          ) : null}
          <SearchInput
            value={query}
            onValueChange={setQuery}
            placeholder={t('vehiclePage.data.searchRaw')}
          />
          <Button variant="outline" size="sm" onClick={copy} disabled={!raw}>
            <Copy />
            {t('vehiclePage.data.copyJson')}
          </Button>
        </>
      }
    >
      {rows.length === 0 ? (
        <EmptyState title={t(raw ? 'vehiclePage.data.noMatch' : 'vehiclePage.data.noRaw')} />
      ) : (
        <dl className="grid grid-cols-1 text-sm md:grid-cols-2">
          {rows.map((row) => (
            <div
              key={`${row.column ? 'c' : 'p'}:${row.key}`}
              className="flex min-w-0 items-baseline justify-between gap-3 border-b border-border px-3 py-1.5"
            >
              <dt className="min-w-0 truncate font-mono text-xs" title={row.key}>
                {row.key}
                {row.column ? (
                  <span className="ml-1.5 text-muted-foreground">
                    {t('vehiclePage.data.column')}
                  </span>
                ) : null}
              </dt>
              <dd className="shrink-0 tabular-nums">
                {formatNumber(row.value, { maximumFractionDigits: 6 })}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </SectionCard>
  );
}
