import { describe, expect, it } from 'vitest';
import { exportQuery } from '../schemas.journal.js';
import { planQuery } from '../schemas.js';

/**
 * A query string carries `false` as text, and `z.coerce.boolean()` reads any
 * non-empty text as true — `?includeDisabled=false` listed disabled plans.
 */
describe('maintenance query booleans', () => {
  it('reads "false" as false and "true" as true', () => {
    expect(planQuery.parse({ includeDisabled: 'false' }).includeDisabled).toBe(false);
    expect(planQuery.parse({ includeDisabled: 'true' }).includeDisabled).toBe(true);
    expect(exportQuery.parse({ attachments: 'false' }).attachments).toBe(false);
    expect(exportQuery.parse({ attachments: '1' }).attachments).toBe(true);
  });

  it('leaves an absent flag absent and refuses nonsense', () => {
    expect(planQuery.parse({}).includeDisabled).toBeUndefined();
    expect(planQuery.safeParse({ includeDisabled: 'maybe' }).success).toBe(false);
  });
});
