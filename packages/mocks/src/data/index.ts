export { faker } from '../seeded';

/**
 * The deterministic demo dataset, split by what each part describes.
 *
 * A fixed seed keeps the fleet stable across reloads, which means the ORDER
 * these files are evaluated in decides which vehicle gets which plate. They are
 * re-exported in the order they were written in, and each one imports only from
 * the files above it, so the dataset is the one that was here when this was a
 * single 467-line file. `__tests__/fingerprint.test.ts` holds that.
 */

export * from './auth';
export * from './catalog';
export * from './events';
export * from './fleet';
export * from './helpers';
export * from './primitives';
// No faker here, so its place in the evaluation order above does not matter.
export * from './sortVehicles';
export * from './stillTrack';
export * from './trips';
export * from './webhooks';
