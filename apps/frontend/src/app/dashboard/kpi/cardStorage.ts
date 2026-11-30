import { CARD_WIDTHS, GROUPINGS, METRICS, VIZ_TYPES } from './constants';
import { validateDateRange } from './dateRange';
import type { CardConfig } from './types';

const STORAGE_KEY = 'routly-kpi-cards';

// --- LocalStorage ---
//
// The board lives on the server now (`useKpiBoard`). What remains here is the
// one-way door out of local storage: read the old board once so it can be
// pushed up, then clear it so a second machine does not resurrect it.

export function loadCards(): CardConfig[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeCard).filter((card): card is CardConfig => card !== null);
  } catch {
    return [];
  }
}

export function clearLocalCards(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage unavailable — the board is already on the server either way
  }
}

export function generateId(): string {
  return `card-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const METRIC_KEYS = new Set(METRICS.map((m) => m.key));
const GROUPING_KEYS = new Set(GROUPINGS.map((g) => g.key));
const VIZ_KEYS = new Set(VIZ_TYPES.map((v) => v.key));
const CARD_WIDTH_VALUES = new Set(CARD_WIDTHS.map((w) => w.value));
const VIZ_NEEDS_GROUPING = new Map(VIZ_TYPES.map((v) => [v.key, v.needsGrouping]));
const VIZ_SUPPORTS_SECONDARY = new Map(VIZ_TYPES.map((v) => [v.key, v.supportsSecondary]));

function sanitizeCard(value: unknown): CardConfig | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<CardConfig>;

  if (typeof candidate.id !== 'string' || candidate.id.length === 0) return null;
  if (typeof candidate.title !== 'string') return null;
  if (!candidate.vizType || !VIZ_KEYS.has(candidate.vizType)) return null;
  if (!candidate.metric || !METRIC_KEYS.has(candidate.metric)) return null;
  if (!candidate.grouping || !GROUPING_KEYS.has(candidate.grouping)) return null;
  if (!candidate.cardWidth || !CARD_WIDTH_VALUES.has(candidate.cardWidth)) return null;
  if (!candidate.dateRange || typeof candidate.dateRange !== 'object') return null;

  const from = candidate.dateRange.from;
  const to = candidate.dateRange.to;
  if (typeof from !== 'string' || typeof to !== 'string') return null;
  if (validateDateRange(from, to)) return null;

  const filters = sanitizeFilters(candidate.filters);
  const needsGrouping = VIZ_NEEDS_GROUPING.get(candidate.vizType) ?? false;
  const supportsSecondary = VIZ_SUPPORTS_SECONDARY.get(candidate.vizType) ?? false;
  const grouping =
    needsGrouping && candidate.grouping === 'none' ? 'byVehicle' : candidate.grouping;
  const secondaryMetric =
    supportsSecondary && candidate.secondaryMetric && METRIC_KEYS.has(candidate.secondaryMetric)
      ? candidate.secondaryMetric
      : undefined;

  const gridPosition = sanitizeGridPosition(candidate.gridPosition);
  const now = new Date().toISOString();
  return {
    id: candidate.id,
    title: candidate.title,
    vizType: candidate.vizType,
    metric: candidate.metric,
    secondaryMetric,
    grouping,
    cardWidth: candidate.cardWidth,
    dateRange: { from, to },
    filters,
    gridPosition,
    createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : now,
    updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : now,
  };
}

function sanitizeGridPosition(
  pos: CardConfig['gridPosition'] | undefined
): CardConfig['gridPosition'] {
  if (!pos || typeof pos !== 'object') return undefined;
  if (typeof pos.x !== 'number' || typeof pos.y !== 'number') return undefined;
  if (typeof pos.w !== 'number' || typeof pos.h !== 'number') return undefined;
  return { x: pos.x, y: pos.y, w: pos.w, h: pos.h };
}

function sanitizeFilters(filters: CardConfig['filters'] | undefined): CardConfig['filters'] {
  if (!filters || typeof filters !== 'object') return {};

  const normalize = (ids: unknown): string[] | undefined => {
    if (!Array.isArray(ids)) return undefined;
    const valid = ids.filter((id): id is string => typeof id === 'string' && id.length > 0);
    return valid.length > 0 ? valid : undefined;
  };

  return {
    vehicleIds: normalize(filters.vehicleIds),
    groupIds: normalize(filters.groupIds),
    driverIds: normalize(filters.driverIds),
  };
}
