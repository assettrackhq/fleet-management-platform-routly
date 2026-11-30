import type { Translation } from '../en';
import { alerts, timeline, trips } from './activity';
import { auth, common, error, tabs } from './common';
import { driver, fleet, map, status, statusTowed, time, vehicle, zone } from './fleet';
import { driving, fuel, insights } from './insights';
import { reports } from './reports';
import { maintenance, notificationSettings, periods, profile, settings } from './settings';

/**
 * Spanish, written against the English file.
 *
 * Fleet vocabulary follows what the Spanish-language telematics market
 * actually uses rather than a literal rendering: a vehicle at rest with the
 * engine running is «Ralentí», not «inactivo»; a geofence is «zona»; a harsh
 * braking event is «frenada brusca».
 */
export const es: Translation = {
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
};
