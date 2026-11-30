import { LoadingState } from '@routly/ui';
import { Link } from '@tanstack/react-router';
import { Settings2 } from 'lucide-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/app/dashboard/components';
import { FilterBar } from '@/components/FilterBar';
import { Button, Card, PageBody, PageHeader, PageShell } from '@/components/ui';
import { useAlerts, useDelayedFlag, useRole } from '@/hooks';
import { toIsoRange } from '@/lib/dates';
import { loadFailed } from '@/lib/loadFailed';
import { useUrlFilters } from '@/lib/urlState';
import { AlertBulkBar } from './components/AlertBulkBar';
import { AlertFilters } from './components/AlertFilters';
import { AlertList } from './components/AlertList';
import { AlertStateTabs } from './components/AlertStateTabs';
import { AlertsEmpty } from './components/AlertsEmpty';
import { type AlertFilterValue, countAlertFilters, NO_FILTERS } from './components/filters';
import { useRowSelection } from './selection';
import { useAlertActions } from './useAlertActions';

/**
 * Open and resolved, and nothing in between.
 *
 * It was three tabs — new, "in hand", resolved — the on-call model from
 * incident tools, where a page has to be claimed before anyone works it. A
 * fleet's alerts are not worked like that: Samsara's inbox archives, Motive
 * marks read, Geotab dismisses, and each keeps one working list with the
 * closed ones a filter away. So acknowledging is a mark on the row — who has
 * it — and the list a dispatcher works from is everything not yet resolved.
 */
const DEFAULTS = { state: 'open' as 'open' | 'resolved', unseen: false, ...NO_FILTERS };

export default function AlertsPage() {
  const { t } = useTranslation();
  const { isAtLeast } = useRole();
  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const { state, unseen } = filters;

  const range = filters.from ? toIsoRange(filters.from, filters.to || filters.from) : null;
  const query = useAlerts({
    state,
    status: state === 'open' && unseen ? 'NEW' : undefined,
    severity: filters.severity || undefined,
    type: filters.type || undefined,
    vehicleId: filters.vehicle || undefined,
    q: filters.q || undefined,
    from: range?.from,
    to: range?.to,
    limit: 100,
  });
  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage, refetch } = query;
  // Held back so a 60ms answer does not flash a spinner; see useDelayedFlag.
  const showLoading = useDelayedFlag(isLoading);

  const alerts = data?.alerts ?? [];
  const counts = data?.counts ?? {};
  const openCount = (counts.NEW ?? 0) + (counts.ACKNOWLEDGED ?? 0);
  const selection = useRowSelection(alerts.map((alert) => alert.id));
  const isFiltered = Object.entries(NO_FILTERS).some(
    ([key]) => filters[key as keyof AlertFilterValue] !== ''
  );

  const { change, changeSelected, isBulkPending, isBusy } = useAlertActions(selection);

  const updateFilters = useCallback(
    (next: Partial<AlertFilterValue>) => {
      selection.clear();
      setFilters(next);
    },
    [selection.clear, setFilters]
  );

  return (
    <PageShell>
      <PageBody fill>
        <PageHeader
          title={t('alerts.title')}
          description={t('alerts.subtitle')}
          actions={
            isAtLeast('MANAGER') ? (
              <Button variant="outline" asChild>
                <Link to="/dashboard/admin/events/types">
                  <Settings2 className="size-4" />
                  {t('alerts.rulesLink')}
                </Link>
              </Button>
            ) : undefined
          }
        />

        <AlertStateTabs
          state={state}
          unseen={unseen}
          newCount={counts.NEW ?? 0}
          openCount={openCount}
          resolvedCount={counts.RESOLVED ?? 0}
          onStateChange={(next) => {
            selection.clear();
            setFilters({ state: next, unseen: false });
          }}
          onToggleUnseen={() => {
            selection.clear();
            setFilters({ unseen: !unseen });
          }}
        />

        <FilterBar
          activeCount={countAlertFilters(filters)}
          onReset={() => updateFilters(NO_FILTERS)}
          filters={<AlertFilters value={filters} onChange={updateFilters} facets={data?.facets} />}
        />

        {selection.ids.length > 0 && (
          <AlertBulkBar
            count={selection.ids.length}
            canAcknowledge={alerts.some(
              (alert) => selection.has(alert.id) && alert.status === 'NEW'
            )}
            canResolve={state === 'open'}
            isBusy={isBulkPending}
            onAcknowledge={() => void changeSelected('ACKNOWLEDGED')}
            onResolve={() => void changeSelected('RESOLVED')}
            onClear={selection.clear}
          />
        )}

        {isLoading && alerts.length === 0 ? (
          showLoading ? (
            <LoadingState label={t('common.loading')} className="min-h-40" />
          ) : null
        ) : loadFailed(query) ? (
          <Card className="gap-0">
            <ListError onRetry={() => void refetch()} />
          </Card>
        ) : alerts.length === 0 ? (
          <AlertsEmpty
            isFiltered={isFiltered || unseen}
            state={state}
            onClear={() => setFilters({ ...NO_FILTERS, unseen: false })}
          />
        ) : (
          <AlertList
            alerts={alerts}
            selection={selection}
            isBusy={isBusy}
            hasMore={hasNextPage}
            isLoadingMore={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
            onAcknowledge={(id) => void change(id, 'ACKNOWLEDGED')}
            onResolve={(id) => void change(id, 'RESOLVED')}
          />
        )}
      </PageBody>
    </PageShell>
  );
}
