import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { admin, bearer } from 'better-auth/plugins';
import { createAccessControl } from 'better-auth/plugins/access';
import { adminAc, defaultStatements, userAc } from 'better-auth/plugins/admin/access';
import { genericOAuth } from 'better-auth/plugins/generic-oauth';
import { config } from '../config/env.js';
import { authPrisma } from './authPrisma.js';
import { oauthConfig } from './oauth/config.js';
import { oauthPlugins } from './oauth/provider.js';
import { deleteOAuthTokensOf } from './oauth/tokens.js';
import { createPrismaClient } from './prismaClient.js';
import { loadSsoConfig } from './ssoConfig.js';

const prisma = createPrismaClient();

// Reading it through `config` is what keeps production safe: the config parse
// refuses a missing, short or placeholder secret (scripts/lib/authSecret.ts) before
// this line gets a value, so a known secret can never reach betterAuth() below.
const authSecret = config.BETTER_AUTH_SECRET;

// Access-control roles aligned with the app's UserRole enum.
// MANAGER carries USER-level Better Auth statements (no admin-plugin API access);
// its elevated capabilities (grant + webhook administration) are enforced by the
// app's own `requireManager` route guard, not by Better Auth — so it is
// intentionally NOT in `adminRoles`.
const ac = createAccessControl(defaultStatements);
const roles = {
  USER: ac.newRole(userAc.statements),
  MANAGER: ac.newRole(userAc.statements),
  ADMIN: ac.newRole(adminAc.statements),
  SUPER_ADMIN: ac.newRole(adminAc.statements),
};

/**
 * The web origins, plus the mobile app's own scheme.
 *
 * A native app has no origin in the browser sense: Better Auth's Expo support
 * completes sign-in by redirecting to `routly://`, and refuses to unless the
 * scheme is trusted here.
 */
const MOBILE_SCHEME = 'routly://';

const trustedOrigins = [
  ...(config.CORS_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  MOBILE_SCHEME,
];

const sso = loadSsoConfig();

/**
 * The identity provider, when a deployment has one.
 *
 * Discovery rather than six endpoint variables: the issuer publishes where its
 * authorization, token and JWKS endpoints are, and `requireIdTokenVerification`
 * insists the document actually carries them — without it an unreachable
 * discovery URL silently downgrades to decoding the ID token without checking
 * its signature, which is not sign-on at all.
 *
 * Sign-up stays off unless a fleet asks for it. Routly is invite-only, and a
 * corporate directory usually knows everybody in the building rather than
 * everybody with a truck.
 */
const ssoPlugins = sso
  ? [
      genericOAuth({
        config: [
          {
            providerId: sso.providerId,
            name: sso.name,
            discoveryUrl: sso.discoveryUrl,
            requireIdTokenVerification: true,
            clientId: sso.clientId,
            clientSecret: sso.clientSecret,
            scopes: sso.scopes,
            disableSignUp: !sso.allowSignUp,
            // Every user needs one, and there is nobody to ask during a
            // redirect, so a provisioned user lands in the configured fleet.
            mapProfileToUser: () =>
              sso.organizationId ? { organizationId: sso.organizationId } : {},
          },
        ],
      }),
    ]
  : [];

/**
 * Better Auth server instance — the single source of authentication.
 *
 * - Email + password only (no social providers).
 * - Invite-only: public sign-up is disabled; users are created by admins
 *   (see services/auth/invite.ts) and assigned to an organization + role.
 * - The `admin` plugin exposes server APIs (createUser/listUsers/setRole/ban),
 *   gated to the app's ADMIN / SUPER_ADMIN roles.
 * - The `bearer` plugin lets SPA/mobile clients send the session as
 *   `Authorization: Bearer <token>` (in addition to cookies).
 */
export const auth = betterAuth({
  database: prismaAdapter(authPrisma(prisma), { provider: 'postgresql' }),
  // Let Prisma's uuid(7) defaults generate every Better Auth row id.
  advanced: { database: { generateId: false } },
  secret: authSecret,
  // With PUBLIC_URL set, the public URL `${PUBLIC_URL}/api/auth` — the OAuth
  // issuer and every endpoint it advertises must be URLs a browser can open.
  // Better Auth then routes on `/api/auth`, so plugins/betterAuth.ts hands it
  // requests under that path. Without it, the long-standing `${BETTER_AUTH_URL}/auth`.
  baseURL: oauthConfig?.issuer ?? (config.BETTER_AUTH_URL || 'http://localhost:3001'),
  // Mounted at /auth on the backend. Nginx/Vite strip the public `/api` prefix,
  // so browser requests to `/api/auth/*` arrive here as `/auth/*`.
  basePath: '/auth',
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    // A reset is how a person takes an account back, so the agents authorised
    // from it lose their tokens too. A changed password and "sign out
    // everywhere" do the same in plugins/betterAuth.oauth.ts.
    onPasswordReset: async ({ user }) => {
      await prisma.$transaction([...deleteOAuthTokensOf(prisma, user.id)]);
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUniqueOrThrow({
            where: { id: session.userId },
            select: { organizationId: true },
          });
          return { data: { ...session, organizationId: user.organizationId } };
        },
      },
    },
    account: {
      create: {
        before: async (account) => {
          const user = await prisma.user.findUniqueOrThrow({
            where: { id: account.userId },
            select: { organizationId: true },
          });
          return { data: { ...account, organizationId: user.organizationId } };
        },
      },
    },
  },
  session: {
    additionalFields: { organizationId: { type: 'string', required: true, input: false } },
  },
  user: {
    additionalFields: {
      organizationId: { type: 'string', required: true, input: true },
      archivedAt: { type: 'date', required: false, input: false },
    },
  },
  account: {
    additionalFields: { organizationId: { type: 'string', required: true, input: false } },
  },
  ...(sso
    ? {
        account: {
          additionalFields: { organizationId: { type: 'string', required: true, input: false } },
          accountLinking: {
            enabled: true,
            // The identity provider is trusted to say who an address belongs
            // to; that is the whole point of configuring one.
            trustedProviders: [sso.providerId],
            // Routly has no self-service sign-up. Every local account exists
            // because an administrator typed that address, so requiring a
            // verification email the product never sends would mean SSO could
            // never attach to the people it is for.
            requireLocalEmailVerified: false,
          },
        },
      }
    : {}),
  plugins: [
    admin({ ac, roles, defaultRole: 'USER', adminRoles: ['ADMIN', 'SUPER_ADMIN'] }),
    bearer(),
    // Native clients cannot hold a browser cookie; this is what lets the Expo
    // app sign in against the same instance as the web app rather than needing
    // an identity provider of its own.
    expo(),
    ...ssoPlugins,
    // OAuth 2.1 authorization server for AI agents; see lib/oauth/provider.ts.
    ...oauthPlugins(),
  ],
});

/** What the sign-in page needs to know, and nothing that is a secret. */
export const ssoPublicConfig = sso
  ? { enabled: true as const, providerId: sso.providerId, name: sso.name }
  : { enabled: false as const };
