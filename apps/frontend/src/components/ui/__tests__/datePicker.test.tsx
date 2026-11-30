import {
  buildRangePresets,
  DatePicker,
  DateRangePicker,
  ISO_DATE,
  outOfBounds,
  parseIsoDate,
} from '@routly/ui';
import { fireEvent, render, screen } from '@testing-library/react';
import { format } from 'date-fns';
import { describe, expect, it, vi } from 'vitest';

/**
 * The pickers replaced `<input type="date">`, which the browser rendered
 * differently everywhere and which let a range end before it began.
 */

const LABELS = {
  today: 'Today',
  yesterday: 'Yesterday',
  last7: 'Last 7 days',
  last30: 'Last 30 days',
  thisMonth: 'This month',
};

describe('parseIsoDate', () => {
  it('reads an ISO date as local midnight, not UTC', () => {
    // `new Date('2026-08-26')` is UTC midnight — the 25th anywhere west of
    // Greenwich. A picker that shifts the date by a day is worse than none.
    const parsed = parseIsoDate('2026-08-26');
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(7);
    expect(parsed?.getDate()).toBe(26);
    expect(parsed?.getHours()).toBe(0);
  });

  it('returns undefined for the empty and malformed values callers hold', () => {
    expect(parseIsoDate('')).toBeUndefined();
    expect(parseIsoDate(undefined)).toBeUndefined();
    expect(parseIsoDate('not a date')).toBeUndefined();
  });
});

describe('outOfBounds', () => {
  it('omits an absent bound instead of passing undefined', () => {
    // react-day-picker treats `{ before: undefined }` as a malformed matcher,
    // not as "no lower bound".
    expect(outOfBounds(undefined, '2026-08-26')).toEqual([{ after: parseIsoDate('2026-08-26') }]);
    expect(outOfBounds('2026-08-01', undefined)).toEqual([{ before: parseIsoDate('2026-08-01') }]);
    expect(outOfBounds('2026-08-01', '2026-08-26')).toHaveLength(2);
    expect(outOfBounds()).toBeUndefined();
  });
});

describe('buildRangePresets', () => {
  it('spans the days each preset claims', () => {
    const presets = buildRangePresets(LABELS);
    const range = (key: string) => presets.find((preset) => preset.key === key)!.range();
    const span = (key: string) => {
      const { from, to } = range(key);
      const days = (parseIsoDate(to)!.getTime() - parseIsoDate(from)!.getTime()) / 86_400_000;
      return Math.round(days) + 1;
    };

    expect(span('today')).toBe(1);
    // Seven days *including* today, so six days back — the off-by-one that
    // turns "last 7 days" into eight.
    expect(span('last7')).toBe(7);
    expect(span('last30')).toBe(30);
    expect(range('today').from).toBe(format(new Date(), ISO_DATE));
  });
});

describe('DatePicker', () => {
  it('reports the chosen day as an ISO string', async () => {
    const onChange = vi.fn();
    render(<DatePicker value="2026-08-15" onChange={onChange} />);

    fireEvent.click(screen.getByRole('button'));
    // The day's accessible name is its full date — "Thursday, August 20th,
    // 2026" — not the number printed in the cell.
    fireEvent.click(await screen.findByRole('button', { name: /August 20th, 2026/ }));

    expect(onChange).toHaveBeenCalledWith('2026-08-20');
  });
});

describe('DateRangePicker', () => {
  it('reports a complete range from a single click', async () => {
    // Whatever the calendar hands over — `to` is optional on its range type —
    // what leaves this component is always two ISO dates. A start with an empty
    // end would have the caller fetching everything since the epoch.
    const onChange = vi.fn();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 7, 26));
    try {
      render(<DateRangePicker value={{ from: '', to: '' }} onChange={onChange} />);
      fireEvent.click(screen.getByRole('button'));
      fireEvent.click(await screen.findByRole('button', { name: /August 10th, 2026/ }));
    } finally {
      vi.useRealTimers();
    }

    const [range] = onChange.mock.calls.at(-1) as [{ from: string; to: string }];
    expect(range.from).toBe('2026-08-10');
    expect(range.to).toBe(range.from);
  });

  it('applies a preset and recognises it as the active one', async () => {
    // Active is worked out by re-running each preset and comparing the dates,
    // not by remembering which button was pressed — so a range typed in the
    // calendar that happens to be "today" lights the button up too.
    //
    // The clock is pinned so `today` here and the preset's own "today" cannot
    // fall on either side of midnight. The presets are found by their text: a
    // role query walks all ~70 calendar buttons and costs ~100 ms per open DOM,
    // which on a loaded machine pushed this test past its 5 s timeout.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 7, 26, 12));
    try {
      const onChange = vi.fn();
      const presets = buildRangePresets(LABELS);
      const today = '2026-08-26';
      const preset = async () => (await screen.findByText('Today')).closest('button');

      const { rerender } = render(
        <DateRangePicker value={{ from: '', to: '' }} onChange={onChange} presets={presets} />
      );

      fireEvent.click(screen.getByRole('button'));
      fireEvent.click((await preset())!);
      expect(onChange).toHaveBeenCalledWith({ from: today, to: today });

      rerender(
        <DateRangePicker value={{ from: today, to: today }} onChange={onChange} presets={presets} />
      );
      fireEvent.click(screen.getByRole('button'));
      expect(await preset()).toHaveAttribute('aria-pressed', 'true');
    } finally {
      vi.useRealTimers();
    }
  });
});
