import type { DrivingCriterionInfo, DrivingLevel } from '@/lib/api';

/**
 * Presentation helpers for the Driving Score screens.
 *
 * No scoring formula lives here: the server computes every score, including
 * the one for a subset of criteria (the calculation is not
 * duplicated in the browser; see `apps/docs/docs/concepts/driving-score.md`).
 * Toggling a criterion off refetches with `criteria=`; nothing is replayed.
 */

/** The default level bands; the settings panel lets an org move them. */
export const DEFAULT_BANDS = { excellent: 95, good: 80, average: 60 } as const;

export interface ScoreBands {
  excellent: number;
  good: number;
  average: number;
}

/** One criterion cell of a summary row: `{ count, amount, cost }`. */
export interface CriterionCell {
  count: number;
  amount: number;
  cost: number;
}

/** Criterion slugs of one row, richest cost first (the table column order). */
export function sortSlugsByCostDesc(cells: Record<string, CriterionCell>): string[] {
  return Object.entries(cells)
    .sort(([, a], [, b]) => b.cost - a.cost)
    .map(([slug]) => slug);
}

/**
 * Scale a day's lost points down to a 100-point stack when they overshoot
 * (`lost_c = 100·cost_c/D_day`, parts scaled to sum 100).
 */
export function normalizeLost(lost: Record<string, number>): Record<string, number> {
  const total = Object.values(lost).reduce((sum, value) => sum + value, 0);
  if (total <= 100) return { ...lost };
  const factor = 100 / total;
  return Object.fromEntries(Object.entries(lost).map(([slug, value]) => [slug, value * factor]));
}

export interface ImpactSlice {
  slug: string;
  name: string;
  share: number;
  colorIndex: number;
}

/** Top-N criteria plus one aggregated "Other" slice for the donut. */
export function topImpact(
  criteria: readonly DrivingCriterionInfo[],
  limit = 5
): { slices: ImpactSlice[]; otherShare: number } {
  const ordered = [...criteria].sort((a, b) => b.share - a.share);
  const slices = ordered.slice(0, limit).map((c) => ({
    slug: c.slug,
    name: c.name,
    share: c.share,
    colorIndex: c.colorIndex,
  }));
  const otherShare = ordered.slice(limit).reduce((sum, c) => sum + c.share, 0);
  return { slices, otherShare };
}

/** Score levels read as judgements: success → primary → warning → error. */
export function levelTextClass(level: DrivingLevel | null | undefined): string {
  switch (level) {
    case 'excellent':
      return 'text-success';
    case 'good':
      return 'text-primary';
    case 'average':
      return 'text-warning';
    case 'poor':
      return 'text-error';
    default:
      return 'text-muted-foreground';
  }
}

// The categorical palette, in token order: one hue per criterion, the same in
// the table, the charts and (in the follow-up) the map and PDF. Indexes wrap,
// so a sixth criterion never renders unstyled. Classes are literals, not
// interpolated — Tailwind only generates what it can read in the source.
const CRITERION_TEXT = [
  'text-event-blue',
  'text-event-green',
  'text-event-red',
  'text-event-yellow',
  'text-event-cyan',
  'text-event-orange',
  'text-event-indigo',
  'text-event-purple',
  'text-event-teal',
  'text-event-amber',
  'text-event-sky',
] as const;

function paletteIndex(colorIndex: number): number {
  return ((colorIndex % CRITERION_TEXT.length) + CRITERION_TEXT.length) % CRITERION_TEXT.length;
}

/** `text-event-*` token for a criterion's `colorIndex`. */
export function criterionTextClass(colorIndex: number): string {
  return CRITERION_TEXT[paletteIndex(colorIndex)];
}

// The same eleven hues as CSS variables, for SVG fills (recharts) that take a
// colour value rather than a class. Each variable carries a value per theme.
const CRITERION_VAR = [
  'var(--event-blue)',
  'var(--event-green)',
  'var(--event-red)',
  'var(--event-yellow)',
  'var(--event-cyan)',
  'var(--event-orange)',
  'var(--event-indigo)',
  'var(--event-purple)',
  'var(--event-teal)',
  'var(--event-amber)',
  'var(--event-sky)',
] as const;

/** `var(--event-*)` for a criterion's `colorIndex`, for chart fills. */
export function criterionColorVar(colorIndex: number): string {
  return CRITERION_VAR[paletteIndex(colorIndex)];
}

interface CriterionMeta {
  slug: string;
  name: string;
  colorIndex: number;
}

/**
 * A filtered summary renumbers `colorIndex` over the criteria it was asked
 * for; the unfiltered list is the stable one. Re-colour (and re-name) each
 * entry from it so a hue never moves when a filter changes.
 */
export function withStableColors<T extends CriterionMeta>(
  criteria: readonly T[],
  meta: readonly CriterionMeta[] | undefined
): T[] {
  if (!meta || meta.length === 0) return [...criteria];
  const bySlug = new Map(meta.map((c) => [c.slug, c]));
  return criteria.map((c) => {
    const stable = bySlug.get(c.slug);
    return stable ? { ...c, name: stable.name, colorIndex: stable.colorIndex } : c;
  });
}
