import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { patchOf } from '../types/patch.js';

const create = z.object({
  name: z.string().min(1),
  color: z.string().default('#3B82F6'),
  isEnabled: z.boolean().default(true),
  note: z.string().nullable().default(null),
  tags: z.array(z.string()).optional(),
});

describe('patchOf', () => {
  it('fills in nothing the client did not send', () => {
    expect(patchOf(create).parse({ name: 'Depot' })).toEqual({ name: 'Depot' });
    expect(patchOf(create).parse({})).toEqual({});
  });

  it('is what create.partial() is not', () => {
    // The bug it exists for: Zod 4 applies defaults inside `.partial()`.
    expect(create.partial().parse({ name: 'Depot' })).toMatchObject({
      color: '#3B82F6',
      isEnabled: true,
    });
  });

  it('still validates what is sent, null included where the field allows it', () => {
    expect(patchOf(create).parse({ isEnabled: false, note: null })).toEqual({
      isEnabled: false,
      note: null,
    });
    expect(() => patchOf(create).parse({ name: '' })).toThrow();
    expect(() => patchOf(create).parse({ color: null })).toThrow();
  });

  it('keeps the object’s handling of unknown keys', () => {
    expect(patchOf(z.strictObject({ a: z.string() })).safeParse({ b: 1 }).success).toBe(false);
    expect(patchOf(z.looseObject({ a: z.string() })).parse({ b: 1 })).toEqual({ b: 1 });
  });
});
