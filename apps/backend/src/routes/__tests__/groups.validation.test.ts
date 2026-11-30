import { describe, expect, it } from 'vitest';
import { createGroupSchema, groupQuerySchema, updateGroupSchema } from '../groups/schemas.js';

/**
 * The real schemas, imported. These were retyped here as "copied for testing",
 * and the copy had drifted from the route (it capped `limit` at 100 where the
 * route allows COLLECTION_MAX_LIMIT), so it passed whatever the route did.
 */

describe('Group Validation Schemas', () => {
  describe('Group Query Schema', () => {
    it('uses defaults for empty query', () => {
      const result = groupQuerySchema.parse({});
      expect(result.page).toBe(1);
      expect(result.limit).toBe(50);
    });

    it('coerces string numbers', () => {
      const result = groupQuerySchema.parse({ page: '2', limit: '25' });
      expect(result.page).toBe(2);
      expect(result.limit).toBe(25);
    });

    it('rejects page less than 1', () => {
      const result = groupQuerySchema.safeParse({ page: 0 });
      expect(result.success).toBe(false);
    });

    it('accepts valid parentId CUID', () => {
      const result = groupQuerySchema.safeParse({
        parentId: 'e5248358-6274-505d-9fc5-e96e60d8c683',
      });
      expect(result.success).toBe(true);
    });

    it('accepts null parentId for root groups', () => {
      const result = groupQuerySchema.parse({ parentId: null });
      expect(result.parentId).toBeNull();
    });
  });

  describe('Create Group Schema', () => {
    it('accepts minimal valid group', () => {
      const result = createGroupSchema.safeParse({
        name: 'Fleet A',
      });
      expect(result.success).toBe(true);
    });

    it('accepts full valid group', () => {
      const result = createGroupSchema.safeParse({
        name: 'Fleet A',
        description: 'Main delivery fleet',
        parentId: 'e5248358-6274-505d-9fc5-e96e60d8c683',
      });
      expect(result.success).toBe(true);
    });

    it('rejects empty name', () => {
      const result = createGroupSchema.safeParse({
        name: '',
      });
      expect(result.success).toBe(false);
    });

    it('rejects name over 100 chars', () => {
      const result = createGroupSchema.safeParse({
        name: 'A'.repeat(101),
      });
      expect(result.success).toBe(false);
    });

    it('rejects description over 500 chars', () => {
      const result = createGroupSchema.safeParse({
        name: 'Valid Name',
        description: 'A'.repeat(501),
      });
      expect(result.success).toBe(false);
    });

    it('accepts null description', () => {
      const result = createGroupSchema.parse({
        name: 'Fleet',
        description: null,
      });
      expect(result.description).toBeNull();
    });
  });

  describe('Update Group Schema', () => {
    it('accepts partial update with name only', () => {
      const result = updateGroupSchema.safeParse({
        name: 'New Name',
      });
      expect(result.success).toBe(true);
    });

    it('accepts empty object (no updates)', () => {
      const result = updateGroupSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('accepts description only update', () => {
      const result = updateGroupSchema.safeParse({
        description: 'Updated description',
      });
      expect(result.success).toBe(true);
    });
  });
});
