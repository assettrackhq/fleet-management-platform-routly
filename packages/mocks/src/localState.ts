/**
 * Demo data that does not come from the API.
 *
 * The KPI board is built by the person using it and kept in `localStorage`, so
 * no mock handler can fill it: a first-time visitor to the demo met "0 cards —
 * no KPI cards yet" and had to imagine the feature. These are the cards a fleet
 * manager would actually build, written once into an empty browser.
 *
 * Nothing here overwrites a choice. If the key exists — the visitor arranged
 * their own board, or cleared it deliberately — it is left alone.
 */

const KPI_STORAGE_KEY = 'routly-kpi-cards';
const KPI_SEEDED_KEY = 'routly-demo-kpi-seeded';

/** Last thirty days, which is what the cards are scoped to. */
function lastThirtyDays() {
  const to = new Date();
  const from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

function card(
  id: string,
  title: string,
  vizType: string,
  metric: string,
  grouping: string,
  cardWidth: number,
  gridPosition: { x: number; y: number; w: number; h: number }
) {
  const now = new Date().toISOString();
  return {
    id,
    title,
    vizType,
    metric,
    grouping,
    cardWidth,
    dateRange: lastThirtyDays(),
    // Follows the calendar, so the demo board never goes stale in a browser.
    rollingDays: 30,
    filters: {},
    gridPosition,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * A board that reads like one somebody keeps: the totals at the top, then who
 * is driving how far, where the harsh braking is, and the shape of the month.
 *
 * Exported because `GET /v1/kpi-cards` answers with this same board: the seed
 * only reaches a browser that has never opened the demo, and a visitor who
 * arrives with the board already stored would otherwise see a different one
 * from the server.
 */
export const DEMO_KPI_CARDS = [
  card('demo-trips', 'Trips', 'singleNumber', 'tripCount', 'none', 4, { x: 0, y: 0, w: 3, h: 2 }),
  card('demo-distance', 'Distance', 'singleNumber', 'totalDistance', 'none', 4, {
    x: 3,
    y: 0,
    w: 3,
    h: 2,
  }),
  card('demo-speeding', 'Speeding events', 'singleNumber', 'speedingCount', 'none', 4, {
    x: 6,
    y: 0,
    w: 3,
    h: 2,
  }),
  card('demo-idle-total', 'Idle time', 'singleNumber', 'totalIdleDuration', 'none', 4, {
    x: 9,
    y: 0,
    w: 3,
    h: 2,
  }),
  card('demo-daily', 'Trips per day', 'verticalBar', 'tripCount', 'byDay', 6, {
    x: 0,
    y: 2,
    w: 8,
    h: 6,
  }),
  card('demo-speeding-daily', 'Speeding per day', 'sparkline', 'speedingCount', 'byDay', 4, {
    x: 8,
    y: 2,
    w: 4,
    h: 6,
  }),
  card('demo-by-vehicle', 'Distance by vehicle', 'horizontalBar', 'totalDistance', 'byVehicle', 6, {
    x: 0,
    y: 8,
    w: 6,
    h: 7,
  }),
  card(
    'demo-braking',
    'Harsh braking by driver',
    'horizontalBar',
    'harshBrakingCount',
    'byDriver',
    6,
    { x: 6, y: 8, w: 6, h: 7 }
  ),
  card('demo-score', 'Driver score', 'horizontalBar', 'driverScore', 'byDriver', 6, {
    x: 0,
    y: 15,
    w: 6,
    h: 7,
  }),
  card('demo-idle', 'Idle time by vehicle', 'dataTable', 'totalIdleDuration', 'byVehicle', 6, {
    x: 6,
    y: 15,
    w: 6,
    h: 7,
  }),
];

export function seedDemoLocalState(): void {
  if (typeof window === 'undefined') return;
  try {
    const alreadySeeded = localStorage.getItem(KPI_SEEDED_KEY) === 'true';
    const hasBoard = localStorage.getItem(KPI_STORAGE_KEY) !== null;
    if (alreadySeeded || hasBoard) return;

    localStorage.setItem(KPI_STORAGE_KEY, JSON.stringify(DEMO_KPI_CARDS));
    localStorage.setItem(KPI_SEEDED_KEY, 'true');
  } catch {
    // Private browsing, storage disabled, quota — the board simply starts empty.
  }
}
