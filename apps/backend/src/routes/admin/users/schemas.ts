import { z } from 'zod';

/**
 * Shapes for the admin user API.
 *
 * The role enum is spelled out rather than imported from Prisma so the request
 * body is validated against exactly the four roles the product knows. It had
 * been missing `MANAGER` in one place — the list filter's cast — which typed a
 * legitimate filter as impossible while the backend granted managers every
 * vehicle in the organisation.
 */

export const ROLES = ['USER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const createUserSchema = z.object({
  email: z.string().email().describe('Login email of the new user. Must be unique.'),
  name: z.string().min(1).max(255).describe('Display name, 1-255 characters.'),
  password: z.string().min(8).max(128).describe('Initial password, 8-128 characters.'),
  role: z.enum(ROLES).default('USER').describe('Role to grant. Defaults to USER.'),
  organizationId: z.string().min(1).describe('Id of the organization the user belongs to.'),
});

export const updateUserSchema = z.object({
  name: z.string().min(1).max(255).optional().describe('New display name, 1-255 characters.'),
  email: z.string().email().optional().describe('New login email. Must be unique.'),
  role: z.enum(ROLES).optional().describe('New role.'),
  organizationId: z.string().optional().describe('Id of the organization to move the user to.'),
  isActive: z.boolean().optional().describe('Set false to block sign-in, true to reactivate.'),
});

export const userParams = z.object({
  id: z.string().min(1).describe('User id.'),
});

export interface UserParams {
  id: string;
}

/** Documentation of the list query. The handler reads the raw strings itself. */
export const listUsersQuery = z.object({
  page: z.string().optional().describe('Page number, starting at 1. Defaults to 1.'),
  limit: z.string().optional().describe('Rows per page, 1-100. Defaults to 20.'),
  search: z.string().optional().describe('Case-insensitive match on name or email.'),
  organizationId: z.string().optional().describe('Only users of this organization.'),
  role: z.enum(ROLES).optional().describe('Only users with this role.'),
  isActive: z
    .enum(['true', 'false'])
    .optional()
    .describe('Only active (true) or deactivated (false) users.'),
});

export interface ListQuerystring {
  page?: string;
  limit?: string;
  search?: string;
  organizationId?: string;
  role?: string;
  isActive?: string;
}

interface SerializableUser {
  id: string;
  email: string;
  name: string | null;
  role: string;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  Organization?: { id: string; name: string; slug: string } | null;
}

/**
 * `lastSignInAt` is the newest session's start, and `activeSessions` counts the
 * ones that have not expired. Better Auth owns the session table and the User
 * row records nothing about signing in, so an administrator looking at an
 * account had no way to tell a colleague on holiday from a dormant account
 * nobody has closed.
 */
export function serializeUser(
  user: SerializableUser,
  sessions?: { lastSignInAt: Date | null; activeSessions: number }
) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.archivedAt === null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    organization: user.Organization,
    lastSignInAt: sessions?.lastSignInAt ?? null,
    activeSessions: sessions?.activeSessions ?? 0,
  };
}
