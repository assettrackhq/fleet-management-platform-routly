/**
 * The JSON schemas Ajv validated the admin organizations routes with before
 * they documented their Zod (`responses.ts`). Kept, and kept
 * overriding what `requestSchemas` derives, so every request is accepted or
 * refused exactly as before — a query string with `isActive=yes`, for one,
 * would start failing against the documented enum.
 */

export const LIST_QUERY_AJV = {
  type: 'object',
  properties: {
    page: { type: 'string' },
    limit: { type: 'string' },
    search: { type: 'string' },
    isActive: { type: 'string' },
  },
};

export const ORGANIZATION_ID_AJV = {
  type: 'object',
  properties: {
    id: { type: 'string' },
  },
  required: ['id'],
};

const ORGANIZATION_FIELDS_AJV = {
  timezone: { type: 'string', maxLength: 100 },
  name: { type: 'string', minLength: 1, maxLength: 255 },
  slug: { type: 'string', minLength: 1, maxLength: 100, pattern: '^[a-z0-9-]+$' },
  isActive: { type: 'boolean' },
  partnerId: { type: 'string', nullable: true },
};

export const CREATE_BODY_AJV = {
  type: 'object',
  properties: ORGANIZATION_FIELDS_AJV,
  required: ['name', 'slug'],
};

export const UPDATE_BODY_AJV = {
  type: 'object',
  properties: ORGANIZATION_FIELDS_AJV,
};
