import { describe, expect, it } from 'vitest';
import { createEventTypeSchema, updateEventTypeSchema } from '../schemas.js';

/**
 * zod 4 fills a `.default()` even inside `.optional()`. On the update body that
 * turned every PATCH into a reset of outputConfig and presets, and made an org
 * admin's display-only edit of a system type a 403 for fields never sent (#165).
 */

describe('updateEventTypeSchema', () => {
  it('leaves out every field the request did not send', () => {
    expect(Object.keys(updateEventTypeSchema.parse({ displayConfig: { priority: 11 } }))).toEqual([
      'displayConfig',
    ]);
    expect(updateEventTypeSchema.parse({ name: 'Renamed' })).toEqual({ name: 'Renamed' });
  });
});

describe('createEventTypeSchema', () => {
  it('still fills the output and domain defaults', () => {
    const parsed = createEventTypeSchema.parse({
      name: 'Custom',
      slug: 'custom',
      triggerType: 'THRESHOLD',
      triggerConfig: { field: 'speed', operator: 'gt', value: 100 },
    });
    expect(parsed.outputConfig).toEqual({});
    expect(parsed.domain).toBe('GENERAL');
  });

  // Event setup sends null for an empty description; create refused it (#276).
  it('accepts a null description, as the update body does', () => {
    const body = {
      name: 'Custom',
      slug: 'custom',
      description: null,
      triggerType: 'THRESHOLD',
      triggerConfig: { field: 'speed', operator: 'gt', value: 100 },
    };
    expect(createEventTypeSchema.parse(body).description).toBeNull();
    expect(updateEventTypeSchema.parse({ description: null }).description).toBeNull();
  });

  // The Active box was stripped, so every new type started switched on (#281).
  it('keeps isActive, and leaves it out when not sent', () => {
    const body = {
      name: 'Custom',
      slug: 'custom',
      triggerType: 'THRESHOLD',
      triggerConfig: { field: 'speed', operator: 'gt', value: 100 },
    };
    expect(createEventTypeSchema.parse({ ...body, isActive: false }).isActive).toBe(false);
    expect(createEventTypeSchema.parse(body)).not.toHaveProperty('isActive');
  });
});
