import { CreateDriverSchema, DriversQueryParamsSchema, UpdateDriverSchema } from '@routly/shared';
import { z } from 'zod';
import { describeFields, pageDescriptions } from '../../schemas/describe.js';

// Validation schemas
export const driverIdParam = z.object({
  id: z.string().uuid().describe('Driver ID (UUID), as returned by listDrivers.'),
});

/**
 * The shared driver schemas with descriptions, for the API document only: the
 * handlers keep parsing the `@routly/shared` originals the web app also uses.
 */
const driverFieldDescriptions = {
  name: 'Full name, 1-100 characters.',
  phone: 'Phone number, up to 20 characters.',
  email: 'Email address. Empty string is treated as none.',
  licenseNumber: 'Driving licence number, up to 50 characters.',
  licenseExpiry: 'Licence expiry date, ISO 8601 (date or date-time).',
  driverKey:
    'Telemetry driver key (iButton/RFID code) that identifies this driver automatically. Unique within the organization.',
  iButtonId: 'iButton (Dallas key) ID, a secondary identifier for information only.',
};

export const driversQueryDocs = describeFields(DriversQueryParamsSchema, {
  ...pageDescriptions(20, 1000),
  search: 'Case-insensitive substring match on name, phone, email, licence number or driver key.',
  isActive: 'true for active drivers, false for deactivated ones. Omit for both.',
  hasDriverKey: 'true for drivers that have a telemetry driver key, false for those without.',
});

export const createDriverDocs = describeFields(CreateDriverSchema, driverFieldDescriptions);

export const updateDriverDocs = describeFields(UpdateDriverSchema, driverFieldDescriptions);
