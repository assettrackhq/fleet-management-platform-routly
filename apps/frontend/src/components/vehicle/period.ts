import { toDateInputValue } from '@/lib/dates';

/**
 * The page's period: whole local days, as the date fields hold them.
 *
 * "Today" starts at local midnight (spec V5, settled 2026-10-06), which is what
 * `toIsoRange` makes of a one-day range. The three presets are the chips beside
 * the date field; anything else the field picks is a custom range.
 */

export type PeriodPreset = 'today' | 'week' | 'month';

export interface DayRange {
  from: string;
  to: string;
}

const PRESET_DAYS: Record<PeriodPreset, number> = { today: 1, week: 7, month: 30 };

export const PERIOD_PRESETS = Object.keys(PRESET_DAYS) as PeriodPreset[];

/** The range a preset stands for, ending today. */
export function presetRange(preset: PeriodPreset, now = new Date()): DayRange {
  const start = new Date(now);
  start.setDate(start.getDate() - (PRESET_DAYS[preset] - 1));
  return { from: toDateInputValue(start), to: toDateInputValue(now) };
}

/** Which preset a range is, if it is one — so the chip stays lit after a reload. */
export function presetOf(range: DayRange, now = new Date()): PeriodPreset | undefined {
  return PERIOD_PRESETS.find((preset) => {
    const candidate = presetRange(preset, now);
    return candidate.from === range.from && candidate.to === range.to;
  });
}

/** The local days a range covers, newest first: the day strip's day picker. */
export function daysIn(range: DayRange): string[] {
  const days: string[] = [];
  const cursor = new Date(`${range.to}T00:00:00`);
  const first = new Date(`${range.from}T00:00:00`).getTime();
  // Bounded, so a hand-edited link with a decade in it cannot hang the page.
  while (cursor.getTime() >= first && days.length < 92) {
    days.push(toDateInputValue(cursor));
    cursor.setDate(cursor.getDate() - 1);
  }
  return days;
}
