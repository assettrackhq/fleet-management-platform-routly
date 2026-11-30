import { formatList, parseList } from '@/lib/urlState';
import type { DrivingTabValue } from './tabs';

/**
 * The eco-driving page's URL state, and how each tab reads it.
 *
 * The ranking (drivers / vehicles tabs) and the violations tab each own their
 * criterion filter: `criteria` is the ranking's — which criteria the server
 * scores with — and `vcriteria` narrows the violation feed. Sharing one key
 * made a criterion picked on the violations tab silently rescore the ranking.
 */
export interface DrivingSearch {
  from: string;
  to: string;
  tab: DrivingTabValue;
  vehicleIds?: string;
  driverIds?: string;
  criteria?: string;
  vcriteria?: string;
  severity?: string;
  minValue?: string;
  /** The violation, driver or vehicle open in the record panel. */
  record?: string;
  /** The panel's tab; `tab` is the page's. */
  panel?: string;
}

export interface DrivingScope {
  from: string;
  to: string;
  vehicleIds: string[];
  driverIds: string[];
}

export function scopeOf(search: DrivingSearch): DrivingScope {
  return {
    from: search.from,
    to: search.to,
    vehicleIds: parseList(search.vehicleIds),
    driverIds: parseList(search.driverIds),
  };
}

export function objectsParamsOf(search: DrivingSearch) {
  return { ...scopeOf(search), criteria: parseList(search.criteria) };
}

export function violationsParamsOf(search: DrivingSearch) {
  return {
    ...scopeOf(search),
    criteria: parseList(search.vcriteria),
    severity: parseList(search.severity),
    minValue: search.minValue ? Number(search.minValue) : undefined,
  };
}

export interface ViolationsPatch {
  criteria?: string[];
  severity?: string[];
  minValue?: number;
}

/** A violations-tab filter change as a URL patch — `criteria` lands in `vcriteria`. */
export function violationsPatchToSearch(patch: ViolationsPatch): Partial<DrivingSearch> {
  return {
    ...('criteria' in patch ? { vcriteria: formatList(patch.criteria ?? []) } : {}),
    ...('severity' in patch ? { severity: formatList(patch.severity ?? []) } : {}),
    ...('minValue' in patch
      ? { minValue: patch.minValue === undefined ? undefined : String(patch.minValue) }
      : {}),
  };
}

/** What every filter but the period goes back to. */
export const CLEAR_DRIVING_FILTERS: Partial<DrivingSearch> = {
  vehicleIds: undefined,
  driverIds: undefined,
  criteria: undefined,
  vcriteria: undefined,
  severity: undefined,
  minValue: undefined,
};

/** How many filters beyond the period are set: the badge on a phone's Filters button. */
export function countDrivingFilters(search: DrivingSearch): number {
  return [
    search.vehicleIds,
    search.driverIds,
    search.criteria,
    search.vcriteria,
    search.severity,
    search.minValue,
  ].filter(Boolean).length;
}
