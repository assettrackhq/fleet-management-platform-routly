/**
 * Fixtures for the operational pages, split by the page they feed.
 *
 * One file per area rather than one file for all of them: the fuel fixtures are
 * derived numbers with their own arithmetic, the rest are flat tables, and at
 * 750 lines together nobody could see where one ended and the next began.
 * Callers import from `./operations` exactly as before.
 */

export * from './admin';
export * from './events';
export * from './fuel';
export * from './fuelEvents';
export { vehiclesInScope } from './fuelObserved';
export * from './fuelVehicle';
export * from './geofenceGroups';
export * from './geofences';
export * from './notifications';
export * from './profiles';
export * from './trackers';
