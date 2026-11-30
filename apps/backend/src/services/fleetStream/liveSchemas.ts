import { z } from 'zod';
import { isoDateTime, responseSchemas } from '../../lib/openapi/response.js';
import { queryStateList } from '../../schemas/common.js';

/** Response shape for GET /v1/fleet/live (see `lib/openapi/response.ts`). */
const currentDriverSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  /** When the current stint began; null for the static default pairing. */
  since: isoDateTime().nullable(),
  source: z.enum(['DEVICE_KEY', 'MANUAL']),
});

/** A state the organization can see, as the legend and the filter list it. */
export const stateCatalogSchema = z.looseObject({
  slug: z.string(),
  name: z.string(),
  color: z.string().nullable(),
  icon: z.string().nullable(),
  priority: z.number(),
  showOnMap: z.boolean(),
  showInUnitList: z.boolean(),
});

/** One state a vehicle is in right now: the catalog entry plus when it began. */
const activeStateSchema = stateCatalogSchema.extend({ since: isoDateTime().nullable() });

export const liveVehicleSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  plateNumber: z.string(),
  group: z.looseObject({ id: z.string(), name: z.string() }).nullable(),
  driver: z.looseObject({ id: z.string(), name: z.string() }).nullable(),
  currentDriver: currentDriverSchema.nullable(),
  assetClass: z.enum(['POWERED', 'UNPOWERED']),
  status: z.enum(['moving', 'parked', 'idle', 'offline']),
  lastSeen: isoDateTime().nullable(),
  position: z
    .looseObject({ lat: z.number(), lon: z.number(), course: z.number().nullable() })
    .nullable(),
  place: z
    .looseObject({
      label: z.string(),
      source: z.enum(['geofence', 'address']),
      geofenceId: z.string().optional(),
    })
    .nullable(),
  sensors: z.record(z.string(), z.union([z.number(), z.boolean(), z.null()])),
  speedLimit: z.number().nullable(),
  fuelTankVolume: z.number().nullable(),
  activeStates: z.array(activeStateSchema),
  primaryState: activeStateSchema.nullable(),
  lastEvent: z
    .looseObject({
      id: z.string(),
      type: z.string(),
      timestamp: isoDateTime(),
      data: z.record(z.string(), z.unknown()).nullable(),
    })
    .nullable(),
});

export const fleetLiveResponses = responseSchemas({
  200: z.looseObject({
    generatedAt: isoDateTime(),
    sensors: z.array(
      z.looseObject({
        key: z.string(),
        unit: z.string().nullable(),
        kind: z.enum(['number', 'boolean']),
        precision: z.number(),
      })
    ),
    /** Every state the organization shows, active or not, highest priority first. */
    states: z.array(stateCatalogSchema),
    vehicles: z.array(liveVehicleSchema),
    total: z.number(),
    isTruncated: z.boolean(),
  }),
});

export const querySchema = z.object({
  search: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe('Case-insensitive substring match on vehicle name or plate number.'),
  groupId: z
    .string()
    .uuid()
    .optional()
    .describe('Only vehicles in this group or any group below it (UUID).'),
  status: z
    .enum(['moving', 'parked', 'idle', 'offline'])
    .optional()
    .describe('Only vehicles in this live status.'),
  state: queryStateList(
    'Only vehicles holding any of these active states, comma-separated (a repeated state= reads the same): system slugs (moving, idling, parked, offline, in-geofence) or configured event slugs: a stateful type while its interval is open, a POINT type with a hold time while its last event is inside the hold. Together with status, a vehicle must also be in that status.'
  ),
  /** Comma-separated, so one vehicle's card can ask for one vehicle. */
  vehicleIds: z
    .string()
    .transform((value) =>
      value
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
    )
    .pipe(z.array(z.string().uuid()).min(1).max(200))
    .optional()
    .describe(
      'Comma-separated vehicle IDs (UUID), 1 to 200 of them. Only those vehicles are returned.'
    ),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(2000)
    .default(500)
    .describe(
      'Maximum vehicles returned, 1-2000. Defaults to 500; isTruncated tells when more exist.'
    ),
});
