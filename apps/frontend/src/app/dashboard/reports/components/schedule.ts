export type Frequency = 'off' | 'daily' | 'weekly' | 'monthly';

export interface ScheduleValue {
  frequency: Frequency;
  time: string;
  /** ISO weekday, Monday is 1. */
  weekday: number;
  /** Day of the month, 1-31; missing days use the last day. */
  day: number;
}

export const DEFAULT_SCHEDULE: ScheduleValue = {
  frequency: 'off',
  time: '06:00',
  weekday: 1,
  day: 1,
};

/** The stored form the API expects, or null when delivery is off. */
export function toScheduleString(value: ScheduleValue): string | null {
  if (value.frequency === 'off') return null;
  if (value.frequency === 'daily') return `daily:${value.time}`;
  if (value.frequency === 'weekly') return `weekly:${value.weekday}:${value.time}`;
  return `monthly:${value.day}:${value.time}`;
}
