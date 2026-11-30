import { describe, expect, it } from 'vitest';
import {
  createVehicleSchema as provisioningCreateSchema,
  updateVehicleSchema as provisioningUpdateSchema,
} from '../../schemas.js';
import { createVehicleSchema, updateVehicleSchema } from '../schemas.js';

describe('Custom-field write boundary', () => {
  it('accepts customFields only on fleet-facing schemas, leaving provisioning strictly value-free', () => {
    const base = { name: 'Truck', plateNumber: 'CF217' };
    const customFields = { cost_centre: 'North' };
    expect(provisioningCreateSchema.safeParse(base).success).toBe(true);
    expect(provisioningUpdateSchema.safeParse({ name: 'Renamed' }).success).toBe(true);
    expect(provisioningCreateSchema.safeParse({ ...base, customFields }).success).toBe(false);
    expect(provisioningUpdateSchema.safeParse({ customFields }).success).toBe(false);
    expect(createVehicleSchema.parse({ ...base, customFields }).customFields).toEqual(customFields);
    expect(updateVehicleSchema.parse({ customFields }).customFields).toEqual(customFields);
    expect(updateVehicleSchema.parse({ name: 'Renamed' })).toEqual({ name: 'Renamed' });
  });
});
