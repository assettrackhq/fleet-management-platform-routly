import { MAX_MESSAGE_LOG_DAYS } from '@routly/shared';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExportControl } from '@/components/ExportControl';
import { Button, EmptyState, Spinner } from '@/components/ui';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import { useVehicleMessages } from '@/hooks';
import { downloadBlobFile } from '@/lib/download';
import { clampWindow } from '../clampWindow';
import { SectionCard } from '../SectionCard';
import { FilterRows } from './FilterRows';
import { type FilterRow, toCsv, toWhere } from './logQuery';
import { MessageTable } from './MessageTable';

/** The API takes at most this many extra columns. */
const MAX_PARAMS = 20;
const PAGE = 200;

interface MessageLogProps {
  vehicleId: string;
  range: { from: string; to: string };
  /** Raw parameter names from the last message, offered as columns and filter keys. */
  paramKeys: string[];
  towed: boolean;
}

/**
 * "Message log": every message the tracker sent in the period's last
 * week, newest first, a page at a time. Filters are built row by row and sent
 * when applied; the loaded rows export as CSV as they stand.
 */
export function MessageLog({ vehicleId, range, paramKeys, towed }: MessageLogProps) {
  const { t } = useTranslation();
  const [params, setParams] = useState<string[]>([]);
  const [draft, setDraft] = useState<FilterRow[]>([]);
  const [where, setWhere] = useState('');
  const window = useMemo(() => clampWindow(range, MAX_MESSAGE_LOG_DAYS), [range]);
  const built = toWhere(draft);

  const log = useVehicleMessages(vehicleId, {
    from: window.from,
    to: window.to,
    limit: PAGE,
    ...(params.length ? { params: params.join(',') } : {}),
    ...(where ? { where } : {}),
  });
  const rows = useMemo(() => log.data?.pages.flatMap((page) => page.rows) ?? [], [log.data]);

  const exportCsv = () =>
    downloadBlobFile(
      new Blob([toCsv(rows, params, towed)], { type: 'text/csv;charset=utf-8' }),
      `messages-${vehicleId}-${window.from.slice(0, 10)}.csv`
    );

  return (
    <SectionCard
      title={t('vehiclePage.log.title')}
      scroll
      notice={
        window.clamped ? t('vehiclePage.data.clamped', { count: MAX_MESSAGE_LOG_DAYS }) : undefined
      }
      actions={
        <>
          <MultiSelectCombobox
            options={paramKeys.map((key) => ({ value: key, label: key }))}
            value={params}
            onChange={(next) => setParams(next.slice(0, MAX_PARAMS))}
            placeholder={t('vehiclePage.log.columns')}
            showSelectAll={false}
            maxDisplayItems={1}
            className="w-56 max-sm:w-full"
          />
          <ExportControl
            formats={['csv']}
            onExport={async () => exportCsv()}
            disabled={rows.length === 0}
          />
        </>
      }
      toolbar={
        <div className="space-y-2">
          <FilterRows
            rows={draft}
            onChange={setDraft}
            keys={['speed', 'course', 'satellites', ...paramKeys]}
          />
          {'error' in built ? (
            <p className="text-xs text-error">{t('vehiclePage.log.invalid')}</p>
          ) : null}
          {draft.length > 0 || where ? (
            <Button
              size="sm"
              onClick={() => 'where' in built && setWhere(built.where)}
              disabled={'error' in built || ('where' in built && built.where === where)}
            >
              {t('vehiclePage.log.apply')}
            </Button>
          ) : null}
        </div>
      }
      footer={
        log.hasNextPage ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void log.fetchNextPage()}
            disabled={log.isFetchingNextPage}
          >
            {log.isFetchingNextPage ? <Spinner size="sm" /> : null}
            {t('vehiclePage.log.more')}
          </Button>
        ) : null
      }
    >
      {log.isLoading ? (
        <div className="flex justify-center p-6">
          <Spinner />
        </div>
      ) : log.isError ? (
        <EmptyState title={t('vehiclePage.log.failed')} />
      ) : rows.length === 0 ? (
        <EmptyState title={t('vehiclePage.log.empty')} />
      ) : (
        <MessageTable rows={rows} params={params} towed={towed} />
      )}
    </SectionCard>
  );
}
