import { type ApiScope, scopesAboveRole } from '@routly/shared';
import type { ApiKeyRole } from '@/lib/api';

/** The scopes a key with this role may hold; the rest are refused by the server. */
export function scopesForRole(scopes: readonly ApiScope[], role: ApiKeyRole): ApiScope[] {
  const refused = new Set(scopesAboveRole(scopes, role));
  return scopes.filter((scope) => !refused.has(scope));
}
