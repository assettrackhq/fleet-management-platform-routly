import type React from 'react';
import type { TooltipValueType } from 'recharts';
import { formatDateTime } from '@/lib/locale';

type NameType = number | string;

export const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
] as const;

export const GRID_STROKE = 'var(--border)';
export const TICK_FILL = 'var(--muted-foreground)';
export const TICK_FONT_SIZE = 12;

export const TOOLTIP_STYLE = {
  contentStyle: {
    backgroundColor: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    fontSize: '12px',
    color: 'var(--foreground)',
  },
  labelStyle: { color: 'var(--muted-foreground)' },
};

export function truncateLabel(label: string, max = 15): string {
  return label.length > max ? `${label.slice(0, max - 1).trimEnd()}…` : label;
}

/**
 * Adapt a plain numeric tooltip formatter to what Recharts 3 hands over.
 *
 * Recharts 2 typed the first argument as whatever the series held, so
 * `(value: number) => ...` compiled. Recharts 3 widened it to
 * `ValueType | undefined` — a value can be a string, a readonly array for a
 * range series, or missing entirely — and every one of our formatters stopped
 * type-checking. They all do the same thing with it, so the coercion lives
 * here once instead of at each chart.
 */
export function numericFormatter<T extends [React.ReactNode, React.ReactNode]>(
  format: (value: number, name: string) => T
): (value: TooltipValueType | undefined, name: NameType | undefined) => T {
  return (value, name) =>
    format(Number(Array.isArray(value) ? value[0] : (value ?? 0)), String(name ?? ''));
}

/** A series keyed by ISO day, read on the axis in the interface's language. */
export function formatDayTick(day: string) {
  const date = new Date(`${day}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? day
    : formatDateTime(date, { day: 'numeric', month: 'short' });
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Rows keyed by calendar day — a `byDay` grouping — read left to right in time. */
export function isDaySeries(names: string[]) {
  return names.length > 0 && names.every((name) => ISO_DAY.test(name));
}
