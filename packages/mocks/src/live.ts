import { fleetTotals } from './data';
import { fleetLive } from './liveBoard';
import { STATE_CATALOG } from './liveStates';
import { DEMO_KPI_CARDS } from './localState';

/**
 * The screens the demo would otherwise open empty.
 *
 * `handlers.ts` ends with wildcards — `GET /v1/*` answers an empty page, the
 * mutations answer success — so an endpoint nobody mocked never breaks the
 * demo, it just shows nothing. That is a worse failure for a demo than an
 * error: a live fleet board with no rows, an alerts screen with no alerts and a
 * dashboard with no cards read as features that do not exist rather than
 * features nobody has configured.
 *
 * Every shape here is the one the frontend declares in `lib/api` — the demo is
 * the only place those types are exercised without a backend, so a mock that
 * merely looks plausible renders blank rows and reports nothing.
 *
 * The data is derived from the same seeded fleet the rest of the demo uses, so
 * a vehicle named on the alerts screen is the one on the map, with the driver
 * the trip list gives it.
 */

export { type AlertStatus, type DemoAlert, demoEventActions, getAlerts } from './liveAlerts';
export { fleetLive } from './liveBoard';

// --- Dashboard cards --------------------------------------------------------

/**
 * The dashboard's cards.
 *
 * The same board `seedDemoLocalState` writes, rather than a second one: the
 * seed only reaches a browser that has never opened the demo, so a returning
 * visitor would otherwise be shown one board by their storage and another by
 * the server. The builder reads a card's whole shape out of `config` — a card
 * whose `vizType` it does not know takes the board down rather than rendering
 * blank — so the fields come from the board the app itself writes.
 */
const demoBoard = DEMO_KPI_CARDS.map(({ id, gridPosition, ...config }, index) => ({
  record: { id, title: config.title, config, position: index, isActive: true },
  placement: [id, gridPosition] as const,
}));

export const kpiCards = demoBoard.map((entry) => entry.record);

/** Where the cards sit. Personal to the viewer, which is why it is stored apart. */
export const kpiLayout = Object.fromEntries(demoBoard.map((entry) => entry.placement));

/**
 * `GET /v1/vehicles/summary`: the fixture totals, plus how many units hold
 * each state the unit list shows, in the catalog's order — counted off the
 * live board, so a trailer is never counted idling, as it never wears it.
 */
export function fleetSummary() {
  const tally = new Map<string, number>();
  for (const row of fleetLive().vehicles) {
    for (const state of row.activeStates) {
      tally.set(state.slug, (tally.get(state.slug) ?? 0) + 1);
    }
  }
  return {
    ...fleetTotals(),
    stateCounts: STATE_CATALOG.filter((state) => state.showInUnitList).map((state) => ({
      ...state,
      count: tally.get(state.slug) ?? 0,
    })),
  };
}
