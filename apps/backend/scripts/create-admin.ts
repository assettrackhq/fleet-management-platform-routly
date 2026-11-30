/**
 * Bootstrap a login-capable account on an invite-only system, which otherwise
 * has a chicken-and-egg problem: nobody can invite the first admin.
 *
 * Usage:
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-strong-password' \
 *   ADMIN_ORG_SLUG=demo-fleet pnpm --filter @routly/backend ops:create-admin
 *
 * It uses a one-off Better Auth instance with sign-up ENABLED (the production
 * instance keeps sign-up disabled), so the password is hashed correctly, then
 * gives the created user its role.
 *
 * `ADMIN_ROLE` defaults to SUPER_ADMIN, which is what bootstrapping the first
 * administrator means. Set it lower for an account that only has to look:
 * MANAGER sees every vehicle in the organisation but is not an admin, so it
 * cannot create users or change anyone else's access. That is the right role
 * for an App Store reviewer, who needs the fleet to be there and nothing else.
 */

import { UserRole } from '@prisma/client';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { createScriptPrismaClient } from '../prisma/client.js';
import { authSecretProblem } from './lib/authSecret.js';

const prisma = createScriptPrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const orgSlug = process.env.ADMIN_ORG_SLUG ?? 'demo-fleet';
  const role = (process.env.ADMIN_ROLE ?? 'SUPER_ADMIN') as UserRole;

  if (!email || !password) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables.');
    process.exit(1);
  }
  if (!Object.values(UserRole).includes(role)) {
    console.error(`ADMIN_ROLE must be one of ${Object.values(UserRole).join(', ')}.`);
    process.exit(1);
  }
  if (!process.env.BETTER_AUTH_SECRET) {
    console.error('Set BETTER_AUTH_SECRET (must match the running server).');
    process.exit(1);
  }
  // The same rules the server applies at boot, so the bootstrap cannot sign the
  // first account's session with a secret the server itself would refuse.
  const secretProblem = authSecretProblem(process.env.NODE_ENV, process.env.BETTER_AUTH_SECRET);
  if (secretProblem) {
    console.error(`BETTER_AUTH_SECRET ${secretProblem}`);
    process.exit(1);
  }

  // A fresh install has no organisation, and nothing else creates one: the
  // demo seed is not for production and reference data is only vocabulary. The
  // first administrator has to bring their organisation with them, or the
  // bootstrap has a step nobody can perform.
  const org =
    (await prisma.organization.findFirst({ where: { slug: orgSlug } })) ??
    (await prisma.organization.create({
      data: {
        slug: orgSlug,
        name: process.env.ADMIN_ORG_NAME || orgSlug,
        isActive: true,
      },
    }));

  const bootstrapAuth = betterAuth({
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    advanced: { database: { generateId: false } },
    databaseHooks: {
      session: {
        create: { before: async (session) => ({ data: { ...session, organizationId: org.id } }) },
      },
      account: {
        create: { before: async (account) => ({ data: { ...account, organizationId: org.id } }) },
      },
    },
    session: {
      additionalFields: { organizationId: { type: 'string', required: true, input: false } },
    },
    account: {
      additionalFields: { organizationId: { type: 'string', required: true, input: false } },
    },
    secret: process.env.BETTER_AUTH_SECRET,
    emailAndPassword: { enabled: true, disableSignUp: false },
    user: {
      additionalFields: {
        organizationId: { type: 'string', required: true, input: true },
        archivedAt: { type: 'date', required: false, input: false },
      },
    },
  });

  await bootstrapAuth.api.signUpEmail({
    body: {
      email,
      password,
      name: process.env.ADMIN_NAME || 'Administrator',
      organizationId: org.id,
    },
  });

  const user = await prisma.user.update({
    where: { email },
    data: { role, emailVerified: true, archivedAt: null },
  });

  console.log(`Created ${user.role} ${user.email} (org: ${org.slug}). You can now sign in.`);
}

main()
  .catch((e) => {
    console.error('Failed to create admin:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
