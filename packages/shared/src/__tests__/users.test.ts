import { describe, expect, it } from 'vitest';
import { TableColumnsSchema, UserRoleSchema, UserSchema } from '../types/users.js';

/**
 * Exactly what `serializeUser` in `apps/backend/src/routes/admin/users.ts` sends.
 * If that function changes shape, this fixture is the thing that should be
 * updated with it — and this suite is what notices when it isn't.
 */
const wireUser = {
  id: '019a8ca0-1234-7000-8000-000000000001',
  email: 'driver@example.com',
  name: 'A Driver',
  role: 'MANAGER',
  isActive: true,
  createdAt: '2026-01-21T09:00:00.000Z',
  updatedAt: '2026-01-21T09:00:00.000Z',
  organization: {
    id: '019a8ca0-1234-7000-8000-000000000002',
    name: 'Example Haulage',
    slug: 'example-haulage',
  },
};

/** The fixture minus one key, to check what the schema insists on. */
function without(key: keyof typeof wireUser): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...wireUser };
  delete copy[key];
  return copy;
}

describe('UserRoleSchema', () => {
  it('names every role the database can hold', () => {
    // MANAGER was absent while the backend granted it org-wide vehicle access.
    expect(UserRoleSchema.options).toEqual(['USER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']);
  });

  it('rejects a role the enum does not define', () => {
    expect(UserRoleSchema.safeParse('OWNER').success).toBe(false);
  });
});

describe('UserSchema', () => {
  it('parses what the users route actually returns', () => {
    const parsed = UserSchema.parse(wireUser);
    expect(parsed.role).toBe('MANAGER');
    expect(parsed.organization?.slug).toBe('example-haulage');
  });

  it('does not demand fields the route has never sent', () => {
    // `auth0Sub` and a flat `organizationId` were both required here, so every
    // real response failed to parse. Neither may come back.
    const keys = Object.keys(UserSchema.shape);
    expect(keys).not.toContain('auth0Sub');
    expect(keys).not.toContain('organizationId');
  });

  it('accepts a user with no organisation resolved', () => {
    expect(UserSchema.safeParse(without('organization')).success).toBe(true);
    expect(UserSchema.safeParse({ ...wireUser, organization: null }).success).toBe(true);
  });

  it('holds email to a non-null address, as the column is', () => {
    expect(UserSchema.safeParse({ ...wireUser, email: null }).success).toBe(false);
  });

  it('still requires the fields the route does send', () => {
    expect(UserSchema.safeParse(without('isActive')).success).toBe(false);
  });
});

describe('TableColumnsSchema', () => {
  it('accepts per-table orders and per-table resets', () => {
    expect(TableColumnsSchema.safeParse({ fleet: ['name', 'status'], trips: null }).success).toBe(
      true
    );
  });

  it('rejects table ids that are not identifiers and lists past the bounds', () => {
    expect(TableColumnsSchema.safeParse({ 'not a table!!': ['a'] }).success).toBe(false);
    expect(
      TableColumnsSchema.safeParse(
        Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`t${i}`, ['a']]))
      ).success
    ).toBe(false);
    expect(
      TableColumnsSchema.safeParse({ fleet: Array.from({ length: 65 }, () => 'a') }).success
    ).toBe(false);
  });
});
