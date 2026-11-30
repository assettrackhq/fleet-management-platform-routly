/** The categories a unit panel widget opens into, in the panel's order. */
export const DRILL_SECTIONS = ['sensors', 'trips', 'events', 'maintenance', 'fuel'] as const;

export type DrillSection = (typeof DRILL_SECTIONS)[number];

/**
 * How far into one unit the map view is: which category, which row of it,
 * which day, and the events type filter. All of it lives in the URL beside `?vehicle=`, so a reload or
 * a shared link lands on the same trip drawn on the same map.
 */
export interface DrillState {
  section?: DrillSection;
  /** The row picked in the category: a trip, an event, a fill, a service record. */
  item?: string;
  /** `YYYY-MM-DD`; absent means today. */
  day?: string;
  /** The Events category's type filter; absent means every type. */
  eventType?: string;
}

interface UnitSearch extends DrillState {
  vehicle?: string;
  record?: string;
  tab?: string;
}

/**
 * The map view's search params after the reader picks a unit or lets it go.
 *
 * The pick is `?vehicle=`, the param a vehicle page already links here with.
 * The units view's `?record=` and its tab go, and so does any drill-down: it
 * belonged to the unit before.
 */
export function unitSearch<T extends UnitSearch>(previous: T, vehicle: string | null): T {
  return {
    ...previous,
    vehicle: vehicle ?? undefined,
    record: undefined,
    tab: undefined,
    section: undefined,
    item: undefined,
    day: undefined,
    eventType: undefined,
  };
}

/** The search params with the drill-down replaced; the rest stays. */
export function drillSearch<T extends UnitSearch>(previous: T, next: DrillState): T {
  return {
    ...previous,
    section: next.section,
    item: next.item,
    day: next.day,
    eventType: next.eventType,
  };
}

/** Sections an unpowered unit has no use for: it carries no tank. */
const POWERED_ONLY: ReadonlySet<DrillSection> = new Set(['fuel']);

/** The sections this unit offers; a towed asset has no engine or fuel to show. */
export function sectionsFor(towed: boolean): readonly DrillSection[] {
  return towed ? DRILL_SECTIONS.filter((section) => !POWERED_ONLY.has(section)) : DRILL_SECTIONS;
}
