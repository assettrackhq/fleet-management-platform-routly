import { describe, expect, it } from 'vitest';
import { createUserSchema, ROLES, serializeUser, updateUserSchema } from '../schemas.js';

/**
 * `MANAGER` was missing from the list filter's cast while the backend already
 * treated managers as a first-class role — `UNRESTRICTED_ROLES` grants them
 * every vehicle in the organisation. One list of the four roles now feeds the
 * create body, the update body and the filter.
 */

const base = {
  id: 'usr_1',
  email: 'driver@example.com',
  name: 'A Driver',
  role: 'MANAGER',
  archivedAt: null,
  createdAt: new Date('2026-08-01T00:00:00Z'),
  updatedAt: new Date('2026-08-02T00:00:00Z'),
};

describe('user schemas', () => {
  it('knows all four roles, manager included', () => {
    expect(ROLES).toEqual(['USER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']);
    for (const role of ROLES) {
      expect(updateUserSchema.parse({ role }).role).toBe(role);
    }
  });

  it('refuses a role the product does not have', () => {
    expect(() => updateUserSchema.parse({ role: 'OWNER' })).toThrow();
  });

  it('will not create an account on a password the login would reject', () => {
    const body = { email: 'a@b.co', name: 'A', organizationId: 'org_1' };
    expect(() => createUserSchema.parse({ ...body, password: 'short' })).toThrow();
    expect(createUserSchema.parse({ ...body, password: 'longenough' }).role).toBe('USER');
  });
});

describe('serialized user', () => {
  it('reports when they last signed in and how many sessions are live', () => {
    const lastSignInAt = new Date('2026-08-25T18:00:00Z');
    const user = serializeUser(base, { lastSignInAt, activeSessions: 2 });
    expect(user.lastSignInAt).toBe(lastSignInAt);
    expect(user.activeSessions).toBe(2);
  });

  it('says never rather than nothing when they have not signed in', () => {
    // Better Auth owns the session table and the User row records nothing about
    // signing in, so absent has to be an explicit null the screen can render.
    const user = serializeUser(base);
    expect(user.lastSignInAt).toBeNull();
    expect(user.activeSessions).toBe(0);
  });

  it('never leaks anything that is not asked for', () => {
    const user = serializeUser({ ...base, Organization: { id: 'o', name: 'N', slug: 's' } });
    expect(Object.keys(user).sort()).toEqual(
      [
        'activeSessions',
        'createdAt',
        'email',
        'id',
        'isActive',
        'lastSignInAt',
        'name',
        'organization',
        'role',
        'updatedAt',
      ].sort()
    );
  });
});
