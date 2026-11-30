import { format } from 'date-fns';
import { ISO_DATE } from './DatePicker';

export interface DateRangeValue {
  /** ISO `yyyy-MM-dd`. */
  from: string;
  /** ISO `yyyy-MM-dd`. */
  to: string;
}

export interface DateRangePreset {
  key: string;
  label: string;
  range: () => DateRangeValue;
}

/** The five ranges every screen offers, once the caller has named them. */
export function buildRangePresets(labels: {
  today: string;
  yesterday: string;
  last7: string;
  last30: string;
  thisMonth: string;
}): DateRangePreset[] {
  const iso = (date: Date) => format(date, ISO_DATE);
  const daysAgo = (days: number) => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date;
  };

  return [
    {
      key: 'today',
      label: labels.today,
      range: () => ({ from: iso(new Date()), to: iso(new Date()) }),
    },
    {
      key: 'yesterday',
      label: labels.yesterday,
      range: () => ({ from: iso(daysAgo(1)), to: iso(daysAgo(1)) }),
    },
    {
      key: 'last7',
      label: labels.last7,
      range: () => ({ from: iso(daysAgo(6)), to: iso(new Date()) }),
    },
    {
      key: 'last30',
      label: labels.last30,
      range: () => ({ from: iso(daysAgo(29)), to: iso(new Date()) }),
    },
    {
      key: 'thisMonth',
      label: labels.thisMonth,
      range: () => {
        const now = new Date();
        return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(now) };
      },
    },
  ];
}
