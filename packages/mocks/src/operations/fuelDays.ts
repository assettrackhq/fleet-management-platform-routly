const DAY = 86_400_000;

/**
 * The calendar day a window's day stands for. A window starts at the viewer's
 * local midnight, which in UTC is often the evening before, so the date is
 * read at midday instead.
 */
export const calendarDay = (dayStart: number) =>
  new Date(dayStart + DAY / 2).toISOString().slice(0, 10);
