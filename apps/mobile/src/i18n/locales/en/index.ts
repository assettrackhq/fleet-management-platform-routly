import { alerts, timeline, trips } from './activity';
import { auth, common, error, tabs } from './common';
import { driver, fleet, map, status, statusTowed, time, vehicle, zone } from './fleet';
import { driving, fuel, insights } from './insights';
import { reports } from './reports';
import { maintenance, notificationSettings, periods, profile, settings } from './settings';

/**
 * The base language. Every other locale is written against this file, so a key
 * that exists here and nowhere else falls back to English rather than showing
 * the key itself.
 *
 * One file per area rather than one file for everything: at six hundred lines
 * the single file had become unreviewable, and a change to a settings string
 * should not share a diff with a change to a map string.
 */
export const en = {
  error,
  common,
  auth,
  tabs,
  fleet,
  map,
  time,
  status,
  statusTowed,
  vehicle,
  driver,
  zone,
  trips,
  timeline,
  alerts,
  insights,
  fuel,
  driving,
  reports,
  settings,
  profile,
  notificationSettings,
  periods,
  maintenance,
} as const;

/**
 * The shape every locale must fill: English's keys, with the values widened
 * back to `string`. Without the widening `as const` would demand that a
 * translation be spelled exactly like the English it replaces.
 *
 * Recursive rather than two levels deep — some sections nest further, and a
 * fixed depth silently collapsed those into `string`.
 *
 * A missing key is a type error rather than a key rendered on screen.
 */
type Widen<T> = T extends string ? string : { [K in keyof T]: Widen<T[K]> };

export type Translation = Widen<typeof en>;
