/** What the list is narrowed by, as the URL holds it: comma-joined lists, ISO days. */
export interface AlertFilterValue {
  q: string;
  severity: string;
  type: string;
  vehicle: string;
  from: string;
  to: string;
}

export const NO_FILTERS: AlertFilterValue = {
  q: '',
  severity: '',
  type: '',
  vehicle: '',
  from: '',
  to: '',
};

/** How many filters are set (the period counts once): the badge on a phone's Filters button. */
export function countAlertFilters(value: AlertFilterValue): number {
  return [value.q, value.severity, value.type, value.vehicle, value.from || value.to].filter(
    Boolean
  ).length;
}
