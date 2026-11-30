/**
 * What a machine credential may touch, on top of the role behind it.
 *
 * A role says how much a person may do. A scope says how much of that one API
 * key or one OAuth grant is trusted with, so an admin can hand an agent a key
 * that reads the fleet and nothing else. Both checks apply: a scope never lifts
 * a request past its role.
 *
 * Browser sessions carry no scopes and are limited by role alone.
 */
export const API_SCOPES = ['read', 'write', 'commands', 'commands:control', 'admin'] as const;

export type ApiScope = (typeof API_SCOPES)[number];

/**
 * Commands that change what a vehicle physically does: the immobiliser, the
 * digital outputs, a tracker reboot and raw device text. They need
 * `commands:control`, which is never granted by default, never backfilled onto
 * an existing key and never offered to an OAuth client.
 */
export const CONTROL_COMMAND_TYPES = [
  'ENGINE_STOP',
  'ENGINE_RESUME',
  'OUTPUT_ON',
  'OUTPUT_OFF',
  'REBOOT',
  'CUSTOM',
] as const;

/** Scopes an OAuth client may ask for. `commands:control` is not one of them. */
export const OAUTH_GRANTABLE_SCOPES: readonly ApiScope[] = ['read', 'write', 'commands', 'admin'];

export function isApiScope(value: string): value is ApiScope {
  return (API_SCOPES as readonly string[]).includes(value);
}

/** `commands:control` implies `commands`; nothing else implies anything. */
export function hasScope(granted: readonly string[], needed: ApiScope): boolean {
  if (granted.includes(needed)) return true;
  return needed === 'commands' && granted.includes('commands:control');
}

/** The roles a key can be issued with, lowest first. */
const KEY_ROLE_RANK = { USER: 0, MANAGER: 1, ADMIN: 2, SUPER_ADMIN: 3 } as const;

/**
 * The lowest key role that may hold each scope.
 *
 * A scope is never a way around a role, so a scope the role cannot use would be
 * a key that looks more capable than it is. `commands:control` sits at ADMIN
 * although a MANAGER may resume an engine or toggle an output: the same scope
 * also carries ENGINE_STOP, REBOOT and CUSTOM, and a grant that half works is
 * worse than one that is plainly refused.
 */
export const SCOPE_MIN_ROLE: Record<ApiScope, 'USER' | 'MANAGER' | 'ADMIN'> = {
  read: 'USER',
  write: 'USER',
  commands: 'MANAGER',
  'commands:control': 'ADMIN',
  admin: 'ADMIN',
};

/** Scopes a key with this role cannot hold. Empty when the grant is coherent. */
export function scopesAboveRole(scopes: readonly ApiScope[], role: string): ApiScope[] {
  const rank = KEY_ROLE_RANK[role as keyof typeof KEY_ROLE_RANK] ?? 0;
  return scopes.filter((scope) => KEY_ROLE_RANK[SCOPE_MIN_ROLE[scope]] > rank);
}
