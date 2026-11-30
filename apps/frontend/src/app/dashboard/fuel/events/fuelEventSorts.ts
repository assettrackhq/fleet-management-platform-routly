/**
 * The server's fuel-event sort keys: a column the table sorts by names one of
 * these. The route's `?sort=` validator and the request both read this list,
 * so a newly sortable column cannot be accepted by one and dropped by the
 * other.
 */
export const FUEL_EVENT_SORTS = ['timestamp', 'vehicle', 'driver', 'type', 'volume'] as const;

export type FuelEventSortKey = (typeof FUEL_EVENT_SORTS)[number];

export function toFuelEventSort(field: string): FuelEventSortKey {
  return (FUEL_EVENT_SORTS as readonly string[]).includes(field)
    ? (field as FuelEventSortKey)
    : 'timestamp';
}
