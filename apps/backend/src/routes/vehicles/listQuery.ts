import { stateListAjv } from '../../schemas/common.js';

/** Existing Ajv request validation for the vehicle list. */
export const listQuery = {
  type: 'object',
  properties: {
    page: { type: 'number', default: 1 },
    limit: { type: 'number', default: 20 },
    search: { type: 'string' },
    groupId: { type: 'string' },
    driverId: { type: 'string' },
    isActive: { type: 'boolean' },
    date: { type: 'string', format: 'date' },
    from: { type: 'string', format: 'date' },
    to: { type: 'string', format: 'date' },
    status: { type: 'string', enum: ['moving', 'parked', 'idle', 'offline'] },
    state: stateListAjv,
    sort: {
      type: 'string',
      enum: ['name', 'status', 'lastSeen', 'speed', 'trips', 'distance', 'driver', 'driverSince'],
    },
    dir: { type: 'string', enum: ['asc', 'desc'] },
  },
};
