import { NotebookPen, Plus, RefreshCw } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  PageBody,
  PageHeader,
  PageShell,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { useUrlFilters } from '@/lib/urlState';
import { type RecordSearch, recordSearch } from '../recordSearch';
import {
  CostsTab,
  IntervalsTab,
  JournalTab,
  MaintenanceModals,
  SummaryTab,
  TemplatesTab,
} from './components';
import { type StatusFilter, useMaintenancePage } from './hooks';

type MaintenanceView = 'journal' | 'summary' | 'intervals' | 'costs' | 'templates';
type MaintenanceSearch = RecordSearch & { view: MaintenanceView };

export default function MaintenancePage() {
  const { t } = useTranslation();
  const page = useMaintenancePage();
  // The section opens on its journal; the tab and the open row live in the URL.
  const defaults = useMemo<MaintenanceSearch>(() => ({ view: 'journal' }), []);
  const [search, setSearch] = useUrlFilters(defaults);
  const tab = search.view;
  const setTab = (view: string) =>
    setSearch({ view: view as MaintenanceView, record: undefined, tab: undefined });
  const panel = {
    selectedId: search.record ?? null,
    tab: search.tab ?? 'home',
    onSelect: (id: string | null) => setSearch((previous) => recordSearch(previous, id)),
    onTab: (next: string) => setSearch({ tab: next === 'home' ? undefined : next }),
  };

  // A tile leads to the intervals with the matching filter — a counter that
  // leads nowhere is decoration.
  const selectStatus = (filter: StatusFilter) => {
    page.setFilter(filter);
    setTab('intervals');
  };

  return (
    <PageShell>
      <PageBody fill>
        <PageHeader
          title={t('maintenance.title')}
          description={t('maintenance.subtitle')}
          actions={
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => page.refetch()}
                aria-label={t('common.refresh')}
              >
                <RefreshCw className={`h-4 w-4 ${page.isLoading ? 'animate-spin' : ''}`} />
              </Button>
              {page.canEdit && (
                <>
                  <Button variant="outline" onClick={() => page.newRecord()}>
                    <NotebookPen className="h-4 w-4" />
                    {t('maintenance.recordNew')}
                  </Button>
                  <Button variant="outline" onClick={() => page.setBulkOpen(true)}>
                    {t('maintenance.bulkPlans')}
                  </Button>
                  <Button onClick={page.openCreate}>
                    <Plus className="h-4 w-4" />
                    {t('maintenance.newPlan')}
                  </Button>
                </>
              )}
            </>
          }
        />

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="journal">{t('maintenance.journal')}</TabsTrigger>
            <TabsTrigger value="summary">{t('maintenance.summary')}</TabsTrigger>
            <TabsTrigger value="intervals">{t('maintenance.intervals')}</TabsTrigger>
            <TabsTrigger value="costs">{t('maintenance.costs')}</TabsTrigger>
            <TabsTrigger value="templates">{t('maintenance.templates')}</TabsTrigger>
          </TabsList>

          <TabsContent value="summary">
            <SummaryTab
              summary={page.summary}
              isLoading={page.isLoadingSummary}
              isError={page.isSummaryError}
              onRetry={page.refetch}
              onSelect={selectStatus}
              onComplete={page.setCompleting}
              onOpenJournal={() => setTab('journal')}
            />
          </TabsContent>

          <TabsContent value="intervals" className="flex flex-col gap-3">
            <IntervalsTab
              plans={page.plans}
              allPlans={page.allPlans}
              isLoading={page.isLoading}
              isError={page.isError}
              onRetry={page.refetch}
              canEdit={page.canEdit}
              filter={page.filter}
              onFilter={page.setFilter}
              onComplete={page.setCompleting}
              onEdit={page.openEdit}
              onDelete={page.askDelete}
            />
          </TabsContent>

          <TabsContent value="journal">
            <JournalTab
              plans={page.allPlans}
              canEdit={page.canEdit}
              onLogWork={page.canEdit ? page.newRecord : undefined}
              panel={panel}
              editing={{
                canEdit: page.canEdit,
                plans: page.allPlans,
                isSaving: page.isUpdatingRecord,
                onSave: page.updateRecord,
              }}
            />
          </TabsContent>

          <TabsContent value="costs">
            <CostsTab />
          </TabsContent>

          <TabsContent value="templates">
            <TemplatesTab />
          </TabsContent>
        </Tabs>
      </PageBody>

      <MaintenanceModals page={page} />
    </PageShell>
  );
}
