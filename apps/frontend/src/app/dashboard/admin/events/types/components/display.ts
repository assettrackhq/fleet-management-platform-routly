import type { EventTypeWithCategory } from '@/lib/api';

/** The stored display, read defensively: old rows predate the column. */
export function eventTypeDisplay(eventType: EventTypeWithCategory | undefined) {
  const stored = (eventType?.displayConfig as Record<string, unknown> | null | undefined) ?? {};
  const bool = (value: unknown, fallback: boolean) =>
    typeof value === 'boolean' ? value : fallback;
  const num = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return {
    showOnMap: bool(stored.showOnMap, true),
    showInUnitList: bool(stored.showInUnitList, true),
    color: typeof stored.color === 'string' ? stored.color : null,
    icon: typeof stored.icon === 'string' ? stored.icon : null,
    priority: num(stored.priority, 0),
    holdMinutes: num(stored.holdMinutes, 0),
  };
}
