import { cn } from '@/lib/utils';

/**
 * The row's shape, shared with the list's header so the column names sit over
 * their columns. Laid out by the list's width, not the window's: wide, one
 * line of columns; narrower, the vehicle and its deliveries drop under the
 * alert with the actions beside them. The time and the actions get a column
 * each, so the actions' width does not come out of the alert's line.
 *
 * The actions are icons now, two at most, so their column is a fixed 5.5rem on
 * every tab rather than sized to the longest label a tab happened to carry.
 */
export const ALERT_ROW = cn(
  'grid items-center gap-x-2 gap-y-1.5 py-3 pr-4 pl-3 @md:gap-x-4',
  'grid-cols-[auto_minmax(0,1fr)_auto_auto]',
  "[grid-template-areas:'check_main_main_when'_'meta_meta_actions_actions']",
  "@md:[grid-template-areas:'check_main_main_when'_'._meta_actions_actions']",
  '@4xl:grid-cols-[auto_minmax(0,1fr)_minmax(0,13rem)_7rem_3.5rem_5.5rem]',
  "@4xl:[grid-template-areas:'check_main_vehicle_when_delivery_actions']"
);
