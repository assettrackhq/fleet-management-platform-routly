import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecordColumn, RecordSort } from '@/components/records';
import type { EcoSummaryBase } from '@/lib/api';
import { RankingTable } from '../driving/RankingTable';
import { SeverityBadge } from './SeverityBadge';
import { COMPONENT_LABEL_KEYS, COMPONENT_ORDER, formatScore, scoreToSeverity } from './utils';

export interface EcoRankingRow extends EcoSummaryBase {
  id: string;
  label: string;
}

interface EcoRankingTableProps {
  /** Preference id for the column choice, e.g. `eco-efficiency-drivers`. */
  tableId: string;
  title: string;
  rows: EcoRankingRow[];
  /** Header label for the entity column (e.g. "Driver" or "Vehicle"). */
  entityLabel: string;
  isFetching?: boolean;
}

type SortField = 'avgEcoScore' | keyof typeof COMPONENT_LABEL_KEYS;

// A ranking is inherently "top N", so cap the rendered rows after sorting.
const RANKING_ROW_LIMIT = 100;

const figure = (value: string | number) => <span className="tabular-nums">{value}</span>;

/** The efficiency tab's eco-score ranking, worst first, on the record table. */
export function EcoRankingTable({
  tableId,
  title,
  rows,
  entityLabel,
  isFetching,
}: EcoRankingTableProps) {
  const { t } = useTranslation();
  const [sort, setSort] = useState<RecordSort>({ field: 'avgEcoScore', direction: 'asc' });

  const sorted = useMemo(() => {
    const field = sort.field as SortField;
    const getVal = (r: EcoRankingRow): number =>
      field === 'avgEcoScore' ? (r.avgEcoScore ?? -1) : (r.components[field] ?? -1);
    const asc = sort.direction === 'asc';
    return [...rows].sort((a, b) => (asc ? getVal(a) - getVal(b) : getVal(b) - getVal(a)));
  }, [rows, sort]);
  const rank = useMemo(() => new Map(sorted.map((row, index) => [row.id, index + 1])), [sorted]);

  const columns: RecordColumn<EcoRankingRow>[] = [
    {
      key: 'rank',
      mobile: 'meta',
      header: '#',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums text-muted-foreground">{rank.get(row.id)}</span>
      ),
    },
    {
      key: 'label',
      mobile: 'title',
      header: entityLabel,
      render: (row) => <span className="font-medium text-foreground">{row.label}</span>,
    },
    {
      key: 'trips',
      mobile: 'primary',
      header: t('eco.trips'),
      align: 'right',
      render: (row) => figure(row.tripCount),
    },
    {
      key: 'avgEcoScore',
      mobile: 'status',
      header: t('eco.ecoScore'),
      align: 'right',
      sortable: true,
      render: (row) => (
        <SeverityBadge
          level={row.level ?? scoreToSeverity(row.avgEcoScore)}
          score={row.avgEcoScore}
        />
      ),
    },
    ...COMPONENT_ORDER.map(
      (key): RecordColumn<EcoRankingRow> => ({
        key,
        header: t(COMPONENT_LABEL_KEYS[key]),
        align: 'right',
        sortable: true,
        render: (row) => figure(formatScore(row.components[key])),
      })
    ),
  ];

  return (
    <RankingTable
      tableId={tableId}
      title={title}
      columns={columns}
      rows={sorted.slice(0, RANKING_ROW_LIMIT)}
      rowKey={(row) => row.id}
      sort={sort}
      onSortChange={setSort}
      emptyTitle={t('eco.noData')}
      isFetching={isFetching}
      footer={
        rows.length > RANKING_ROW_LIMIT && (
          <p className="text-xs text-muted-foreground">
            {t('common.showingTopOf', { limit: RANKING_ROW_LIMIT, total: rows.length })}
          </p>
        )
      }
    />
  );
}
