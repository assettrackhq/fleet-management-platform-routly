import { z } from 'zod';
import { TelemetryProviders } from '../providers.js';
import { AssetClasses } from '../telemetry.js';
import { CustomFieldValuesSchema } from './customFields.js';
import { VehicleProfileFields } from './vehicleProfile.js';
import { FuelTypes, VehicleTypes } from './vehicles.js';

// ============================================
// Pagination & API Response Types
// ============================================

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

// ============================================
// Driver & Group Types
// ============================================

export const DriverSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100),
  phone: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
  licenseNumber: z.string().nullable().optional(),
  licenseExpiry: z.string().datetime().nullable().optional(),
  driverKey: z.string().nullable().optional(),
  iButtonId: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
});

export type Driver = z.infer<typeof DriverSchema>;

/**
 * Who is behind the wheel right now, and since when.
 *
 * The open `DriverAssignment` interval answers first: a key card never touches
 * `Vehicle.driverId`, so the static pairing alone misses every key
 * identification. With no open interval there is no driver at all.
 */
export const CurrentDriverSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100),
  /** When the current stint began. */
  since: z.string().datetime().nullable(),
  source: z.enum(['DEVICE_KEY', 'MANUAL']),
});

export type CurrentDriver = z.infer<typeof CurrentDriverSchema>;

// Driver with relations (for detailed views)
export interface DriverWithRelations extends Driver {
  vehicles?: Array<{
    id: string;
    name: string;
    plateNumber: string;
  }>;
  _count?: {
    vehicles: number;
  };
}

export const VehicleGroupSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100),
  description: z.string().nullable().optional(),
  parentId: z.string().uuid().nullable().optional(),
});

export type VehicleGroup = z.infer<typeof VehicleGroupSchema>;

// ============================================
// Vehicle Position & Stats Types
// ============================================

const VehiclePositionSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  speed: z.number().min(0),
  course: z.number().min(0).max(360).nullable().optional(),
  timestamp: z.string().datetime(),
  // Null for a towed asset, which has no engine to report on.
  ignition: z.boolean().nullable(),
  fuelLevel: z.number().min(0).nullable().optional(),
  mileage: z.number().min(0).nullable().optional(),
});

export type VehiclePosition = z.infer<typeof VehiclePositionSchema>;

const VehicleStatsSchema = z.object({
  distance: z.number().min(0), // km
  maxSpeed: z.number().min(0), // km/h
  avgSpeed: z.number().min(0), // km/h
  points: z.number().int().min(0),
  trips: z.number().int().min(0),
  speedingCount: z.number().int().min(0),
  harshCount: z.number().int().min(0),
  idleMinutes: z.number().int().min(0),
  fuelUsed: z.number().min(0).optional(), // liters consumed
});

export type VehicleStats = z.infer<typeof VehicleStatsSchema>;

// ============================================
// Vehicle Types
// ============================================

export const VehicleResponseSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100),
  plateNumber: z.string(),
  brand: z.string().nullable().optional(),
  model: z.string().nullable().optional(),
  year: z.number().int().min(1900).max(2100).nullable().optional(),
  color: z.string().nullable().optional(),
  vin: z.string().nullable().optional(),
  providerDeviceId: z.string().nullable().optional(),
  provider: z.enum(TelemetryProviders).nullable().optional(),
  ident: z.string().nullable().optional(), // Device IMEI
  driverId: z.string().uuid().nullable().optional(),
  groupId: z.string().uuid().nullable().optional(),
  driver: DriverSchema.nullable().optional(),
  group: VehicleGroupSchema.nullable().optional(),
  /** The live answer to "who is driving", assignment first, static default next. */
  currentDriver: CurrentDriverSchema.nullable().optional(),
  fuelTankVolume: z.number().min(0).nullable().optional(),
  initialMileage: z.number().min(0).nullable().optional(),
  speedLimit: z.number().int().min(0).nullable().optional(),
  // Optional because a client that predates the column still parses: callers
  // fall back to POWERED, which is what a fleet is until someone says otherwise.
  assetClass: z.enum(AssetClasses).optional(),
  insuranceExpiry: z.string().datetime().nullable().optional(),
  inspectionExpiry: z.string().datetime().nullable().optional(),
  vehicleType: z.enum(VehicleTypes).nullable().optional(),
  fuelType: z.enum(FuelTypes).nullable().optional(),
  ...VehicleProfileFields,
  // Admin provisioning responses project a subset of the vehicle columns.
  customFields: CustomFieldValuesSchema.optional(),
  payloadKg: z.number().min(0).nullable().optional(),
  initialEngineHours: z.number().min(0).nullable().optional(),
  registrationExpiry: z.string().datetime().nullable().optional(),
  icon: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  simPhone: z.string().nullable().optional(),
  deviceInstalledAt: z.string().datetime().nullable().optional(),
  isActive: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  lastPosition: VehiclePositionSchema.nullable().optional(),
  todayStats: VehicleStatsSchema.optional(),
});
