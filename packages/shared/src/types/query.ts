import { z } from 'zod';

// ============================================
// Query-string primitives
// ============================================

/**
 * Query-string boolean.
 *
 * `z.coerce.boolean()` is WRONG for query strings: it uses JS truthiness, so
 * `Boolean('false') === true` and `?flag=false` is read as TRUE. This schema
 * parses the value the way a query string actually carries booleans:
 *
 *   true  <- true, 'true', '1'
 *   false <- false, 'false', '0', '' (present-but-empty)
 *
 * Anything else throws (a real, unexpected value should not silently pass).
 * Wrap with `.optional()` at the call site when the filter is optional.
 */
export const queryBoolean = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0' || normalized === '') return false;
  }
  return value;
}, z.boolean());
