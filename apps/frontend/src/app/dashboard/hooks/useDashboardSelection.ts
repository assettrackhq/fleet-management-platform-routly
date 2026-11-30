import { useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { type DrillState, drillSearch, unitSearch } from '../drillSearch';
import { type RecordSearch, recordSearch } from '../recordSearch';
import type { DashboardView } from './useViewMode';

export function useDashboardSelection(view: DashboardView) {
  const navigate = useNavigate();
  const {
    vehicle: focus,
    record: recorded,
    tab: panelTab,
    section,
    item,
    day,
    eventType,
  } = useSearch({ from: '/_authenticated/dashboard/' });
  const [selectedId, setSelectedId] = useState<string | null>(focus ?? recorded ?? null);
  // The router's search updater is typed against the union of every route's
  // params; these are this route's, and the cast is the one place the generic
  // helper cannot name them. The map view keeps its pick in `?vehicle=`, beside
  // the drill-down into it; the units view in `?record=`, beside its tab.
  const openRecord = (record: string | null) =>
    void navigate({
      search: ((previous: RecordSearch) =>
        view === 'map' ? unitSearch(previous, record) : recordSearch(previous, record)) as never,
      replace: true,
    });
  // Into a category is a step the browser's back undoes; within one, it is not.
  const drillInto = (next: DrillState) =>
    void navigate({
      search: ((previous: RecordSearch) => drillSearch(previous, next)) as never,
      replace: next.section === section,
    });
  const handleSelect = (id: string) => {
    const next = selectedId === id ? null : id;
    setSelectedId(next);
    openRecord(next);
  };
  const closePanel = () => {
    setSelectedId(null);
    openRecord(null);
  };
  const setPanelTab = (tab: string) => {
    void navigate({
      search: ((previous: Record<string, unknown>) => ({
        ...previous,
        tab: tab === 'home' ? undefined : tab,
      })) as never,
      replace: true,
    });
  };

  return {
    recorded,
    panelTab,
    section,
    item,
    day,
    eventType,
    selectedId,
    setSelectedId,
    drillInto,
    handleSelect,
    closePanel,
    setPanelTab,
  };
}
