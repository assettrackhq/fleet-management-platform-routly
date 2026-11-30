/**
 * Set the password of an existing user.
 *
 * `create-admin` only bootstraps a brand-new account: Better Auth refuses to
 * sign up an address that already exists, so a forgotten password left no way
 * back in short of deleting the user. This writes the credential row directly,
 * hashed by the same function the sign-in path verifies against, and then
 * re-reads it and verifies — so a success message means the login will work.
 *
 * It also covers the seeded-user case: a user created by the seed has no
 * credential account at all, and sign-in reports that as "Invalid email or
 * password", indistinguishable from a wrong password.
 *
 * Usage:
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-strong-password' \
 *   pnpm --filter @routly/backend ops:reset-password
 */
import { hashPassword, verifyPassword } from 'better-auth/crypto';
import { createScriptPrismaClient } from '../prisma/client.js';

const prisma = createScriptPrismaClient();

/** Better Auth's provider id for email + password identities. */
const CREDENTIAL = 'credential';
/** Better Auth's default `minPasswordLength`; sign-in rejects anything shorter. */
const MIN_PASSWORD_LENGTH = 8;

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables.');
    process.exit(1);
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    console.error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    process.exit(1);
  }

  // Case-insensitive: a stored address that differs only in case would
  // otherwise look like "no such user" while sign-in still finds it.
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: {
      id: true,
      email: true,
      role: true,
      archivedAt: true,
      organizationId: true,
      banned: true,
    },
  });

  if (!user) {
    const known = await prisma.user.findMany({ select: { email: true }, take: 20 });
    console.error(`No user with email "${email}".`);
    console.error(
      known.length
        ? `   Existing users: ${known.map((u) => u.email).join(', ')}`
        : '   The user table is empty — bootstrap the first admin with ops:create-admin.'
    );
    process.exit(1);
  }

  const account = await prisma.account.findFirst({
    where: { userId: user.id, providerId: CREDENTIAL },
    select: { id: true },
  });

  const hash = await hashPassword(password);

  if (account) {
    await prisma.account.update({ where: { id: account.id }, data: { password: hash } });
  } else {
    await prisma.account.create({
      data: {
        accountId: user.id,
        providerId: CREDENTIAL,
        // Required since `20260826100000_account_issuer`, and the shape Better
        // Auth writes for a local credential. Omitted here, so resetting the
        // password of a user who had no account row failed on a not-null
        // violation — which is the one case this script exists for.
        issuer: `local:${CREDENTIAL}`,
        organizationId: user.organizationId,
        userId: user.id,
        password: hash,
      },
    });
  }

  // Read back and verify, rather than trusting the write.
  const stored = await prisma.account.findFirst({
    where: { userId: user.id, providerId: CREDENTIAL },
    select: { password: true },
  });
  const isUsable =
    Boolean(stored?.password) && (await verifyPassword({ hash: stored!.password!, password }));

  if (!isUsable) {
    console.error(
      'The stored hash does not verify against the new password. Nothing to trust here — investigate before relying on this account.'
    );
    process.exit(1);
  }

  console.log(
    `Password set for ${user.email} (role: ${user.role}, ${account ? 'replaced the existing credential' : 'created the missing credential'}).`
  );
  if (user.archivedAt !== null)
    console.warn('The user is inactive — the app will refuse the session.');
  if (user.banned) console.warn('The user is banned — Better Auth will refuse the sign-in.');
}

main()
  .catch((e) => {
    console.error('Failed to set the password:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
