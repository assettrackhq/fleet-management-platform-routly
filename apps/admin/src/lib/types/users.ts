import type { PaginatedResponse } from './pagination';

export const USER_ROLES = ['USER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

// NOTE: kept hand-written — the SDK user has no `externalAuthId` and marks
// `organization` optional, while UsersPage reads `user.organization.name`.
export interface User {
  id: string;
  externalAuthId: string;
  email: string | null;
  name: string | null;
  /**
   * `MANAGER` was missing here while the backend already treated it as a
   * first-class role — `UNRESTRICTED_ROLES` grants a manager every vehicle in
   * the organisation — so a real manager rendered as an unrecognised role.
   */
  role: UserRole;
  isActive?: boolean;
  createdAt: string;
  updatedAt: string;
  /** Newest session start, or null for an account nobody has ever signed into. */
  lastSignInAt?: string | null;
  /** Sessions that have not expired. */
  activeSessions?: number;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
}

// NOTE: kept hand-written — tied to the hand-written `User` above.
export type UsersResponse = PaginatedResponse<User>;
