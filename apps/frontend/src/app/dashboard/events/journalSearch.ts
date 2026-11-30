import type { JournalSource, Severity } from '@/lib/api';
import { formatList, parseList } from '@/lib/urlState';
import type { JournalViewState } from './journal';

export const SEVERITY_VALUES = [
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
] as const satisfies readonly Severity[];

/** The Events page's search params, as the route validates them. */
export interface JournalSearch {
  vehicles?: string;
  types?: string;
  sources?: string;
  group?: string;
  driver?: string;
  severity?: Severity;
  active?: boolean;
  from?: string;
  to?: string;
  record?: string;
  tab?: string;
}

const SOURCES = new Set<string>(['activity', 'event', 'alert']);

/** The page's state from its URL, so a shared link opens the same table and panel. */
export function fromSearch(search: JournalSearch): JournalViewState {
  return {
    filters: {
      vehicleIds: parseList(search.vehicles),
      types: parseList(search.types),
      sources: parseList(search.sources).filter((value): value is JournalSource =>
        SOURCES.has(value)
      ),
      groupId: search.group ?? null,
      driverId: search.driver ?? null,
      severity: search.severity ?? null,
      active: search.active ?? false,
      from: search.from ?? null,
      to: search.to ?? null,
    },
    record: search.record ?? null,
    tab: search.tab ?? 'home',
  };
}

/** The inverse; defaults are left out so a plain table keeps a plain URL. */
export function toSearch(state: JournalViewState): JournalSearch {
  const { filters } = state;
  return {
    vehicles: formatList(filters.vehicleIds),
    types: formatList(filters.types),
    sources: formatList(filters.sources),
    group: filters.groupId ?? undefined,
    driver: filters.driverId ?? undefined,
    severity: filters.severity ?? undefined,
    active: filters.active || undefined,
    from: filters.from ?? undefined,
    to: filters.to ?? undefined,
    record: state.record ?? undefined,
    tab: state.record && state.tab !== 'home' ? state.tab : undefined,
  };
}
