import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/app/dashboard/components/DashboardStates';
import { PageBoard, type PageBoardState } from '@/components/page-board';
import { type RecordHost, RecordHostContext, RecordPanel } from '@/components/records';
import { PANEL_BESIDE_TABLE, useRecordPanelLabels } from '@/components/records/detail';
import { ChartSkeleton } from '@/components/ui';
import {
  useDrivingCriteria,
  useDrivingMap,
  useDrivingViolations,
  useScoringProfile,
} from '@/hooks';
import { flattenViolation } from '@/lib/violationFormat';
import { useBoardBlocks } from './boardLayouts';
import { CollectingState, SinceNotice } from './SinceState';
import { sinceStatus } from './sinceStatus';
import { TableSkeleton } from './TableCard';
import { useViolationDescriptor } from './useViolationDescriptor';
import { ViolationsTable } from './ViolationsTable';

// MapLibre is the heaviest thing on the page: load it with the tab, not the route.
const ViolationsMap = lazy(() =>
  import('./ViolationsMap').then((mod) => ({ default: mod.ViolationsMap }))
);

interface ViolationsTabParams {
  from: string;
  to: string;
  vehicleIds: string[];
  driverIds: string[];
  criteria: string[];
  severity: string[];
  minValue?: number;
}

/** The violation open in the record panel, and the panel's tab; the page keeps both in its URL. */
interface ViolationPanelState {
  selectedId: string | null;
  tab: string;
  onSelect: (id: string | null) => void;
  onTab: (tab: string) => void;
}

interface ViolationsTabProps {
  params: ViolationsTabParams;
  board: PageBoardState;
  /** Where the page keeps the open violation; without it the tab keeps its own. */
  panel?: ViolationPanelState;
}

/**
 * The violations tab as two blocks: the pin map with its side list,
 * and the newest-first log. Its criterion, severity and magnitude filters sit
 * in the page's filter card and live in the URL. Hues come from the
 * unfiltered criteria list, so picking one never recolours the rest. Only a
 * failed feed replaces the tab: a failed map degrades inside its own card.
 */
export function ViolationsTab({ params, board, panel: hosted }: ViolationsTabProps) {
  const { t } = useTranslation();
  const panelLabels = useRecordPanelLabels();
  const [own, setOwn] = useState({ id: null as string | null, tab: 'home' });
  const panel: ViolationPanelState = hosted ?? {
    selectedId: own.id,
    tab: own.tab,
    onSelect: (id) => setOwn((prev) => ({ id, tab: id ? prev.tab : 'home' })),
    onTab: (tab) => setOwn((prev) => ({ ...prev, tab })),
  };
  const { selectedId, onSelect } = panel;

  const base = useMemo(
    () => ({
      from: params.from,
      to: params.to,
      vehicleIds: params.vehicleIds.length ? params.vehicleIds : undefined,
      driverIds: params.driverIds.length ? params.driverIds : undefined,
      criteria: params.criteria.length ? params.criteria : undefined,
    }),
    [params]
  );

  const meta = useDrivingCriteria(params);
  const feed = useDrivingViolations({
    ...base,
    severity: params.severity.length ? params.severity : undefined,
    minValue: params.minValue,
    limit: 50,
  });
  const pins = useDrivingMap(base);
  const profile = useScoringProfile();

  const since = profile.data?.effective?.drivingScore?.since ?? null;
  const status = sinceStatus(params.from, params.to, since);
  const colorBySlug = useMemo(
    () => new Map((meta.data ?? []).map((c) => [c.slug, c.colorIndex])),
    [meta.data]
  );
  const rows = useMemo(() => (feed.data?.pages ?? []).flatMap((p) => p.rows), [feed.data]);
  const flatRows = useMemo(() => rows.map(flattenViolation), [rows]);
  const { descriptor, isLoading: isPanelLoading } = useViolationDescriptor(selectedId, flatRows);
  // A trip, vehicle or driver named in the panel has no panel here: its own page.
  const recordHost: RecordHost = {
    open: (type, id) => {
      if (type !== 'activity') return false;
      onSelect(id);
      return true;
    },
  };

  const blocks = useBoardBlocks('violations', {
    map: (
      <Suspense fallback={<ChartSkeleton label={t('common.loadingMap')} />}>
        <ViolationsMap
          pins={pins.data?.pins}
          isLoading={pins.isLoading}
          error={pins.error}
          rows={rows}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      </Suspense>
    ),
    table: feed.data ? (
      <ViolationsTable
        rows={flatRows}
        colorBySlug={colorBySlug}
        hasMore={feed.hasNextPage}
        isLoadingMore={feed.isFetchingNextPage}
        onLoadMore={() => void feed.fetchNextPage()}
        isFetching={feed.isFetching && !feed.isFetchingNextPage}
        selectedId={selectedId}
        onSelect={onSelect}
      />
    ) : (
      <TableSkeleton />
    ),
  });

  if (status === 'all' && since) return <CollectingState since={since} />;

  if (feed.error) {
    return <ErrorState message={t('driving.loadFailed')} onRetry={() => feed.refetch()} />;
  }

  return (
    <RecordHostContext.Provider value={recordHost}>
      <div className="space-y-3">
        {status === 'partial' && since ? <SinceNotice since={since} /> : null}
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <PageBoard blocks={blocks} board={board} />
          </div>
          {descriptor && (
            <RecordPanel
              descriptor={descriptor}
              tab={panel.tab}
              onTabChange={panel.onTab}
              onClose={() => onSelect(null)}
              isLoading={isPanelLoading}
              className={PANEL_BESIDE_TABLE}
              {...panelLabels}
            />
          )}
        </div>
      </div>
    </RecordHostContext.Provider>
  );
}
