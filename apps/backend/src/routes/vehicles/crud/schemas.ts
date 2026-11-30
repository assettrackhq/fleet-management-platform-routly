import { vehiclePropertyFields } from '../propertySchemas.js';
import {
  createVehicleSchema as provisioningCreateSchema,
  updateVehicleSchema as provisioningUpdateSchema,
} from '../schemas.js';

// Provisioning keeps the strict base schemas; only fleet-facing writes edit values.
const customFields = { customFields: vehiclePropertyFields.customFields };
export const createVehicleSchema = provisioningCreateSchema.extend(customFields);
export const updateVehicleSchema = provisioningUpdateSchema.extend(customFields);
