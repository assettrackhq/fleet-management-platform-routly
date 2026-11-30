import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Settings } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterBar } from '@/components/FilterBar';
import { BoardControls, usePageBoard } from '@/components/page-board';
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
import { drivingKeys, ecoKeys, useRole } from '@/hooks';
import { getDefaultRange } from '@/lib/dates';
import { useUrlFilters } from '@/lib/urlState';
import { BOARD_KEYS, boardKindOf, useBoardBlocks } from './driving/boardLayouts';
import { DrivingExportButton } from './driving/DrivingExportButton';
import { DrivingFilters } from './driving/DrivingFilters';
import { DrivingSettingsPanel } from './driving/DrivingSettingsPanel';
import {
  CLEAR_DRIVING_FILTERS,
  countDrivingFilters,
  type DrivingSearch,
  objectsParamsOf,
  scopeOf,
  violationsParamsOf,
} from './driving/drivingSearch';
import { EfficiencyTab } from './driving/EfficiencyTab';
import { ObjectsTab } from './driving/ObjectsTab';
import { DRIVING_TABS, type DrivingTabValue } from './driving/tabs';
import { ViolationsTab } from './driving/ViolationsTab';

const KNOWN_TABS = new Set<DrivingTabValue>(DRIVING_TABS.map((t) => t.value));

export default function EcoDrivingPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { isAdmin } = useRole();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const defaults = useMemo<DrivingSearch>(() => ({ ...getDefaultRange(7), tab: 'violations' }), []);
  const [search, setFilters] = useUrlFilters(defaults);
  const tab: DrivingTabValue = KNOWN_TABS.has(search.tab) ? search.tab : defaults.tab;

  const scope = useMemo(() => scopeOf(search), [search]);
  const objectsParams = useMemo(() => objectsParamsOf(search), [search]);
  const violationsParams = useMemo(() => violationsParamsOf(search), [search]);
  const isViolations = tab === 'violations';

  // One arrangement per tab layout; the header's controls act on the open one.
  const pageKey = BOARD_KEYS[boardKindOf(tab)];
  const board = usePageBoard(pageKey, useBoardBlocks(tab));
  const { cancel } = board;
  // Leaving a tab mid-arrangement drops the draft rather than carrying one
  // layout's cells onto another's blocks.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key is the trigger
  useEffect(() => cancel(), [cancel, pageKey]);

  const fetching =
    useIsFetching({ queryKey: drivingKeys.all }) + useIsFetching({ queryKey: ecoKeys.all });

  // The drivers and vehicles rankings share the violation panel's search keys:
  // `?record=` names the open driver or vehicle, `?panel=` its tab.
  const objectsPanel = {
    selectedId: search.record ?? null,
    tab: search.panel ?? 'home',
    onSelect: (id: string | null) =>
      setFilters({ record: id ?? undefined, panel: id ? search.panel : undefined }),
    onTab: (next: string) => setFilters({ panel: next === 'home' ? undefined : next }),
  };

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: drivingKeys.all });
    void queryClient.invalidateQueries({ queryKey: ecoKeys.all });
  };

  return (
    <PageShell>
      <PageBody>
        <PageHeader
          title={t('driving.title')}
          actions={
            board.isEditing ? (
              <BoardControls board={board} />
            ) : (
              <>
                <BoardControls board={board} />
                <DrivingExportButton
                  reportType={isViolations ? 'VIOLATIONS' : 'DRIVING_SCORE'}
                  rowGroupBy={tab === 'vehicles' ? 'VEHICLE' : 'DRIVER'}
                  from={scope.from}
                  to={scope.to}
                  vehicleIds={scope.vehicleIds}
                  driverIds={scope.driverIds}
                  criteria={isViolations ? violationsParams.criteria : objectsParams.criteria}
                  severity={violationsParams.severity}
                  minValue={violationsParams.minValue}
                />
                {isAdmin ? (
                  <Button variant="outline" onClick={() => setSettingsOpen(true)}>
                    <Settings className="h-4 w-4" />
                    {t('driving.settings')}
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={refresh}
                  aria-label={t('driving.refresh')}
                >
                  <RefreshCw className={`h-4 w-4 ${fetching > 0 ? 'animate-spin' : ''}`} />
                </Button>
              </>
            )
          }
        />

        <FilterBar
          activeCount={countDrivingFilters(search)}
          onReset={() => setFilters(CLEAR_DRIVING_FILTERS)}
          filters={<DrivingFilters search={search} onChange={setFilters} />}
        />

        <Tabs
          value={tab}
          onValueChange={(next) =>
            setFilters({ tab: next as DrivingTabValue, record: undefined, panel: undefined })
          }
        >
          <TabsList>
            {DRIVING_TABS.map((def) => (
              <TabsTrigger key={def.value} value={def.value} className="min-h-[44px]">
                {t(def.labelKey)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={tab} className="mt-3">
            {tab === 'drivers' || tab === 'vehicles' ? (
              <ObjectsTab by={tab} params={objectsParams} board={board} panel={objectsPanel} />
            ) : tab === 'violations' ? (
              <ViolationsTab
                params={violationsParams}
                board={board}
                panel={{
                  selectedId: search.record ?? null,
                  tab: search.panel ?? 'home',
                  onSelect: (id) =>
                    setFilters({ record: id ?? undefined, panel: id ? search.panel : undefined }),
                  onTab: (next) => setFilters({ panel: next === 'home' ? undefined : next }),
                }}
              />
            ) : (
              <EfficiencyTab params={scope} board={board} />
            )}
          </TabsContent>
        </Tabs>

        <DrivingSettingsPanel open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      </PageBody>
    </PageShell>
  );
}
