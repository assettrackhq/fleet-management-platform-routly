import { eventTypeOfSlug, SYSTEM_STATE_SLUGS } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { conflict } from '../../utils/httpErrors.js';
import { BUILTIN_ACTIVITY_SLUGS } from '../calculators/engine/builtins.js';

/**
 * Event types emitted by the hardcoded calculators (TripCalculator, IdleCalculator,
 * SpeedCalculator, GeofenceCalculator, HarshEventCalculator, FuelCalculator).
 * Dynamic (user-authored) event types must not collide with these, otherwise their
 * uppercased slug would double-fire alongside the built-in calculators.
 */
const RESERVED_EVENT_TYPES = new Set<string>([
  'IDLE_START',
  'IDLE_END',
  'GEOFENCE_ENTER',
  'GEOFENCE_EXIT',
  'GEOFENCE_DWELL_MIN',
  'GEOFENCE_DWELL_MAX',
  'GEOFENCE_SPEEDING',
  'SPEEDING_START',
  'SPEEDING_END',
  'HARSH_ACCELERATION',
  'HARSH_BRAKING',
  'HARSH_CORNERING',
  'TRIP_START',
  'TRIP_END',
  'FUEL_FILL',
  'FUEL_DRAIN',
  'DRIVER_CHANGED',
]);

/**
 * Returns true if a slug would resolve to a reserved (hardcoded calculator) event
 * type: the event type a slug's events are written under, `eventTypeOfSlug`.
 *
 * The five system states join them: their slugs are seeded, and a custom type
 * under the same slug would shadow them wherever states resolve.
 */
export function isReservedSlug(slug: string): boolean {
  if (RESERVED_EVENT_TYPES.has(eventTypeOfSlug(slug))) return true;
  const dashed = slug.toLowerCase().replace(/_/g, '-');
  return (SYSTEM_STATE_SLUGS as readonly string[]).includes(dashed);
}

/**
 * Whether a slug is one the interval engine's built-ins write `Activity` rows
 * under. A stateful custom type opens its intervals under its own slug, so a
 * custom `geofence-visit` would mix with the engine's visits. Checked on user
 * writes only: the seed writes the system rows that share a slug (`trip`,
 * `idle`, `speeding`, ...) directly.
 */
function isBuiltinActivitySlug(slug: string): boolean {
  return BUILTIN_ACTIVITY_SLUGS.includes(slug.toLowerCase().replace(/_/g, '-'));
}

const ACTIVITY_SLUG_TAKEN =
  'This slug is reserved for the intervals of a built-in calculator. Choose a different slug.';

const SLUG_TAKEN =
  'An event type with this slug, or one writing the same event type, already exists';

/**
 * Whether another type already writes its events under this slug's event
 * type: the slug itself, or its underscored twin — `low-fuel` would write
 * `LOW_FUEL`, the seeded `low_fuel`'s events, and the two would read as one.
 */
async function slugTaken(fastify: FastifyInstance, slug: string, exceptId?: string) {
  const row = await fastify.prisma.eventTypeConfig.findFirst({
    where: {
      slug: { in: [...new Set([slug, slug.replace(/-/g, '_')])] },
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
    select: { id: true },
  });
  return row !== null;
}

/** 409 when a user write would take a built-in activity slug or another type's slug. */
export async function assertSlugFree(fastify: FastifyInstance, slug: string, exceptId?: string) {
  if (isBuiltinActivitySlug(slug)) conflict(ACTIVITY_SLUG_TAKEN);
  if (await slugTaken(fastify, slug, exceptId)) conflict(SLUG_TAKEN);
}
