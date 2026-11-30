import { z } from 'zod';

// ============================================
// User Role Enum
// ============================================

/**
 * The four roles in `UserRole` in `schema.prisma`, in ascending order.
 *
 * `MANAGER` was missing here while the backend treated it as a first-class
 * role — `UNRESTRICTED_ROLES` in `lib/rbac/accessControl.ts` grants it every
 * vehicle in the organisation. Parsing a real manager against this schema
 * failed, and the exported `UserRole` type could not name them at all.
 */
export const UserRoleSchema = z.enum(['USER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']);
export type UserRole = z.infer<typeof UserRoleSchema>;

/**
 * The notification channels' categories, as the API names them.
 *
 * The same seven keys shape the preferences read model
 * (the API's `notifications` field) and the backend's toggle
 * schema. Written once so a new category cannot be added to the settings
 * screen and forgotten in the type, or the other way round.
 */
export const NOTIFICATION_CATEGORIES = [
  'speeding',
  'harsh',
  'idle',
  'geofence',
  'trip',
  'maintenance',
  'fuel',
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

// User Response Schema

const OrganizationRefSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
});

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string().nullable(),
  role: UserRoleSchema,
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  organization: OrganizationRefSchema.nullish(),
});

export type User = z.infer<typeof UserSchema>;

/** A user read through a route that always resolves the organisation. */
export interface UserWithOrganization extends User {
  organization: z.infer<typeof OrganizationRefSchema>;
}

// User Preferences Schema

export const UserPreferencesSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),

  // Display preferences
  language: z.string().default('en'),
  timezone: z.string().default('UTC'),
  dateFormat: z.string().default('DD/MM/YYYY'),
  timeFormat: z.string().default('24h'),

  // Unit preferences
  distanceUnit: z.string().default('km'),
  speedUnit: z.string().default('km/h'),
  volumeUnit: z.string().default('L'),

  // Map preferences
  // 'auto' follows the app theme, and is what the column defaults to.
  mapStyle: z.string().default('auto'),
  mapZoom: z.number().int().min(1).max(20).default(12),
  showTraffic: z.boolean().default(false),
  clusterMarkers: z.boolean().default(true),

  // In-App Notification preferences
  notifyInAppSpeeding: z.boolean().default(true),
  notifyInAppHarsh: z.boolean().default(true),
  notifyInAppIdle: z.boolean().default(true),
  notifyInAppGeofence: z.boolean().default(true),
  notifyInAppTrip: z.boolean().default(false),
  notifyInAppMaintenance: z.boolean().default(true),
  notifyInAppFuel: z.boolean().default(true),

  // Email Notification preferences
  notifyEmailSpeeding: z.boolean().default(true),
  notifyEmailHarsh: z.boolean().default(false),
  notifyEmailIdle: z.boolean().default(false),
  notifyEmailGeofence: z.boolean().default(true),
  notifyEmailTrip: z.boolean().default(false),
  notifyEmailMaintenance: z.boolean().default(true),
  notifyEmailFuel: z.boolean().default(true),
  emailDigest: z.string().nullable().default(null),

  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

// Update User Preferences Schema

const LAYOUT_KEY = z.string().regex(/^[a-zA-Z][\w-]{0,47}$/);
const GRID_SPAN = z.number().int().min(0).max(200);

/**
 * One screen's blocks as a person arranged them: each block's cell on a
 * twelve-column grid, and the blocks they took off it. A block in neither is
 * one the screen gained since, and it takes its default place.
 */
const PageLayoutSchema = z.object({
  items: z.record(LAYOUT_KEY, z.object({ x: GRID_SPAN, y: GRID_SPAN, w: GRID_SPAN, h: GRID_SPAN })),
  hidden: z.array(LAYOUT_KEY).max(50),
});

export type PageLayout = z.infer<typeof PageLayoutSchema>;

/** Every arranged screen, by screen key. Bounded so a preference stays small. */
export const PageLayoutsSchema = z
  .record(LAYOUT_KEY, PageLayoutSchema)
  .refine((layouts) => Object.keys(layouts).length <= 20, 'Too many page layouts');

/**
 * Column keys per record table, in display order — `fleet`, `trips`, and
 * whatever table an issue migrates next. Bounded like the page layouts: a
 * preference stays small, and a table id stays an identifier.
 *
 * Generalises `fleetColumns`, which keeps working: a table with no entry
 * here shows every column it has, except the fleet list, which reads the old
 * `fleetColumns` first so nobody's arrangement is lost in the move. No table
 * inherits another's columns — the keys are per entity.
 */
const TABLE_ID = z.string().regex(/^[a-zA-Z][\w-]{0,31}$/);

export const TableColumnsSchema = z
  .record(TABLE_ID, z.array(z.string().max(64)).max(64).nullable())
  .refine((tables) => Object.keys(tables).length <= 20, 'Too many tables');

export const UpdateUserPreferencesSchema = z.object({
  /** Fleet table column keys, in display order. Null restores the default. */
  fleetColumns: z.array(z.string()).nullable().optional(),
  /** Column keys per table. Null per table restores its default. */
  tableColumns: TableColumnsSchema.nullable().optional(),
  /** The whole map of arranged screens. Null restores every default. */
  pageLayouts: PageLayoutsSchema.nullable().optional(),
  // Display preferences
  language: z.string().min(2).max(10).optional(),
  timezone: z.string().max(50).optional(),
  dateFormat: z.string().max(20).optional(),
  timeFormat: z.enum(['12h', '24h']).optional(),

  // Unit preferences
  distanceUnit: z.enum(['km', 'mi']).optional(),
  speedUnit: z.enum(['km/h', 'mph']).optional(),
  volumeUnit: z.enum(['L', 'gal']).optional(),

  // Map preferences
  // 'auto' belongs here: the switcher offers it, the column defaults to
  // it, and leaving it out made the choice one-way — pick dark once and the
  // API refused every attempt to go back to following the theme.
  mapStyle: z.enum(['auto', 'dark', 'light', 'satellite']).optional(),
  mapZoom: z.number().int().min(1).max(20).optional(),
  showTraffic: z.boolean().optional(),
  clusterMarkers: z.boolean().optional(),

  // In-App Notification preferences
  notifyInAppSpeeding: z.boolean().optional(),
  notifyInAppHarsh: z.boolean().optional(),
  notifyInAppIdle: z.boolean().optional(),
  notifyInAppGeofence: z.boolean().optional(),
  notifyInAppTrip: z.boolean().optional(),
  notifyInAppMaintenance: z.boolean().optional(),
  notifyInAppFuel: z.boolean().optional(),

  // Email Notification preferences
  notifyEmailSpeeding: z.boolean().optional(),
  notifyEmailHarsh: z.boolean().optional(),
  notifyEmailIdle: z.boolean().optional(),
  notifyEmailGeofence: z.boolean().optional(),
  notifyEmailTrip: z.boolean().optional(),
  notifyEmailMaintenance: z.boolean().optional(),
  notifyEmailFuel: z.boolean().optional(),
  emailDigest: z.enum(['daily', 'weekly']).nullable().optional(),
});

export type UpdateUserPreferences = z.infer<typeof UpdateUserPreferencesSchema>;
