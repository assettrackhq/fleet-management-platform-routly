import { toDateInputValue } from '@/lib/dates';

/**
 * Today as the reader's day, inclusive, in the `YYYY-MM-DD` the API takes.
 *
 * The live screen has no period to choose any more, but the figures on it are
 * still a day's worth — the summary strip, and the trips and distance columns
 * headed "Today" — and a day has to be named. Asking for none is not the same
 * as asking for today: the API then uses the server's own day, and at half
 * past one in the morning in Moscow a UTC server is still on yesterday, so
 * the strip and those columns would be a day behind the reader.
 */
export function todayRange(now = new Date()): { from: string; to: string } {
  const day = toDateInputValue(now);
  return { from: day, to: day };
}
