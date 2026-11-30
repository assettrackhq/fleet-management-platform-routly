import type { TelemetryProvider } from '@prisma/client';
import {
  SensorTemplateEntrySchema,
  SensorTemplateSchema,
  TelemetryProviders,
} from '@routly/shared';
import { z } from 'zod';
import { isoDateTime, listResponse, responseSchemas } from '../../lib/openapi/response.js';
import { identWarningSchema } from '../../services/devices/identWarnings.js';
import { propertyDefSchema, propertySchemaSchema } from '../../services/devices/propertySchema.js';

// Both packages describe the same provider values; a Prisma change must match.
const providerSchema = z.enum(
  TelemetryProviders satisfies Record<TelemetryProvider, TelemetryProvider>
);

export const idParam = z.object({ id: z.string().min(1).describe('Device or device type id.') });

export const listDevicesQuery = z.object({
  vehicleId: z.string().optional().describe('Only the device installed in this vehicle.'),
  inStock: z
    .enum(['true', 'false'])
    .optional()
    .describe('"true" lists devices in no vehicle, "false" only installed ones.'),
});

const parameterHintSchema = z.object({
  name: z.string().min(1).max(100).describe('Message parameter, e.g. `can.fuel.level`.'),
  description: z.string().max(300).nullish().describe('What it carries.'),
});

const deviceTypeFields = {
  vendor: z.string().trim().min(1).max(100).describe('Manufacturer, e.g. Teltonika.'),
  model: z.string().trim().min(1).max(100).describe('Model or series, e.g. FMC130.'),
  protocol: z
    .string()
    .trim()
    .max(50)
    .nullish()
    .describe('Channel protocol or tracker family, e.g. teltonika.'),
  propertySchema: propertySchemaSchema.describe(
    'The properties a device of this type carries. Choosing the type gives a device these empty, defaults aside.'
  ),
  parameterHints: z
    .array(parameterHintSchema)
    .max(500)
    .describe('Message parameters this type is known to send, for the sensor editor.'),
  sensorTemplate: SensorTemplateSchema.describe(
    "Sensors a unit with this type's device can be given in one step. Applying it copies them; later edits on either side do not reach the other."
  ),
};

export const createDeviceTypeBody = z.object({
  ...deviceTypeFields,
  protocol: deviceTypeFields.protocol.optional(),
  propertySchema: deviceTypeFields.propertySchema.default([]),
  parameterHints: deviceTypeFields.parameterHints.default([]),
  sensorTemplate: deviceTypeFields.sensorTemplate.default([]),
});

export const updateDeviceTypeBody = z.object({
  vendor: deviceTypeFields.vendor.optional(),
  model: deviceTypeFields.model.optional(),
  protocol: deviceTypeFields.protocol.optional(),
  propertySchema: deviceTypeFields.propertySchema.optional(),
  parameterHints: deviceTypeFields.parameterHints.optional(),
  sensorTemplate: deviceTypeFields.sensorTemplate.optional(),
});

const deviceFields = {
  deviceTypeId: z
    .string()
    .nullable()
    .optional()
    .describe('Catalogue type. Changing it resets properties to the new type’s defaults.'),
  ident: z.string().trim().min(1).max(64).nullable().optional().describe('IMEI. Unique.'),
  phone: z.string().trim().max(30).nullable().optional().describe('SIM phone number.'),
  provider: providerSchema.nullable().optional().describe('e.g. flespi.'),
  providerDeviceId: z
    .string()
    .trim()
    .max(64)
    .nullable()
    .optional()
    .describe("The provider's own id for the device. Unique."),
  installedAt: z.coerce.date().nullable().optional().describe('When it went into the vehicle.'),
  vehicleId: z
    .string()
    .nullable()
    .optional()
    .describe('Vehicle it is installed in; null puts it in stock.'),
  properties: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      "Values of the type's non-secret properties, merged over the current ones; null clears one. Validated against the type's schema."
    ),
  secrets: z
    .record(z.string(), z.string().max(200).nullable())
    .optional()
    .describe(
      "Secret values by key: `password` (the tracker's own) or a secret property of the type. Write-only; empty or null removes one."
    ),
};

export const createDeviceBody = z.object(deviceFields);
export const updateDeviceBody = z.object(deviceFields);

const deviceTypeSchema = z.looseObject({
  id: z.string(),
  vendor: z.string(),
  model: z.string(),
  protocol: z.string().nullable(),
  propertySchema: z.array(propertyDefSchema),
  parameterHints: z.array(parameterHintSchema),
  sensorTemplate: z.array(SensorTemplateEntrySchema),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

const deviceSchema = z.looseObject({
  id: z.string(),
  organizationId: z.string(),
  deviceTypeId: z.string().nullable(),
  deviceType: deviceTypeSchema.nullable().describe('The catalogue type, schema included.'),
  ident: z.string().nullable(),
  phone: z.string().nullable().describe('MANAGER and above; null for other roles.'),
  provider: providerSchema.nullable(),
  providerDeviceId: z.string().nullable(),
  properties: z.record(z.string(), z.unknown()),
  installedAt: isoDateTime().nullable(),
  vehicleId: z.string().nullable(),
  secrets: z
    .array(z.object({ key: z.string(), updatedAt: isoDateTime() }))
    .describe('Which secrets are set, never their values. ADMIN only; empty for other roles.'),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
});

export const deviceTypeListResponses = responseSchemas({ 200: listResponse(deviceTypeSchema) });
export const deviceTypeSavedResponses = responseSchemas({
  200: deviceTypeSchema,
  201: deviceTypeSchema,
});
export const deviceListResponses = responseSchemas({ 200: listResponse(deviceSchema) });
export const deviceResponses = responseSchemas({ 200: deviceSchema, 201: deviceSchema });

export const deviceSavedResponses = responseSchemas({
  200: deviceSchema.extend({ warnings: z.array(identWarningSchema) }),
  201: deviceSchema.extend({ warnings: z.array(identWarningSchema) }),
});
