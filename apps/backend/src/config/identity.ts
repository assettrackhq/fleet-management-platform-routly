import { exactTrue, raw, smtpBoolean, smtpInteger, trimmedDefault } from './parsers.js';

export const identitySchema = {
  OIDC_DEFAULT_ORGANIZATION_ID: raw.describe(
    'Organisation SSO-created users join. Default: unset.'
  ),
  OIDC_DEFAULT_ROLE: trimmedDefault('USER').describe('Role SSO-created users get. Default: USER.'),
  OIDC_DISCOVERY_URL: raw.describe(
    'Discovery document override for non-standard providers. Default: issuer plus /.well-known/openid-configuration.'
  ),
  OIDC_ISSUER: raw.describe(
    'Identity provider issuer; SSO is off unless set. Default: unset; SSO disabled unless issuer or discovery URL is set.'
  ),
  OIDC_PROVIDER_ID: trimmedDefault('sso').describe(
    'Callback path segment for the provider. Default: sso.'
  ),
  OIDC_PROVIDER_NAME: trimmedDefault('Single sign-on').describe(
    'Button label for the provider. Default: Single sign-on.'
  ),
  OIDC_SCOPES: trimmedDefault('openid profile email').describe(
    'Scopes requested from the provider. Default: openid profile email.'
  ),
  PUBLIC_URL: raw.describe(
    'Public origin people open in a browser, with no path and `https` outside localhost, for example `https://fms.example.com`. Turns on the OAuth server: tokens are issued for `PUBLIC_URL/api`, the issuer is `PUBLIC_URL/api/auth` and discovery is `PUBLIC_URL/.well-known/oauth-*`. A value with a path or plain `http` on another host stops the boot. Default: unset; OAuth disabled.'
  ),
  RBAC_UNGRANTED_USER_ACCESS: raw.describe(
    '`=organization` lets an ungranted `USER` see the whole fleet during migration. Default: deny; only exact organization opts in.'
  ),
  SECRETS_MASTER_KEY: raw.describe(
    'Encrypts partner provider tokens at rest; storing without it answers `503`. Default: unset; only validated when encrypting or decrypting.'
  ),
  SKIP_ADMIN_CHECK: exactTrue.describe(
    'Bypasses admin guards. Hard-ignored in production. Only the exact string true enables it; default false.'
  ),
  SKIP_AUTH: exactTrue.describe(
    'Bypasses authentication. Hard-ignored in production. Only the exact string true enables it; default false.'
  ),
  SMTP_FROM: raw.describe(
    'Sender address for notification and report mail. Default: SMTP_USER after trimming.'
  ),
  SMTP_HOST: raw.describe('SMTP host. Empty leaves email off. Default: unset; email disabled.'),
  SMTP_PASSWORD: raw.describe('SMTP password. Default: unset.'),
  SMTP_PORT: smtpInteger(587).describe(
    'SMTP port; `465` implies implicit TLS. Default: 587; parseInt base 10, valid range 1..65535, otherwise fallback.'
  ),
  NOTIFY_EMAIL_THROTTLE_SECONDS: smtpInteger(900).describe(
    'Minimum gap between emails to one person per category. Default: 900; parseInt base 10, valid range 1..65535, otherwise fallback.'
  ),
  OIDC_ALLOW_SIGNUP: raw
    .transform((value) => value?.trim() === 'true')
    .describe(
      'Lets SSO create accounts for unknown emails. Default: false; trim then compare to exact true.'
    ),
  OIDC_CLIENT_ID: raw.describe('OIDC client id. Default: unset.'),
  OIDC_CLIENT_SECRET: raw.describe('OIDC client secret. Default: unset.'),
  APP_URL: raw.describe(
    'Frontend URL fallback for links in notification email. Default: unset; email links use BETTER_AUTH_URL first, otherwise empty.'
  ),
  BETTER_AUTH_SECRET: raw.describe(
    'Signs sessions and auth tokens. Default: unset; production refuses an empty value, a published placeholder or anything under 32 characters.'
  ),
  BETTER_AUTH_URL: raw.describe(
    'Browser-facing base URL of the auth server, used for cookies. Default: http://localhost:3001 for auth; unset for email links.'
  ),
  SMTP_SECURE: smtpBoolean.describe(
    'Forces or disables implicit TLS. Default: true if port is 465; unset or empty uses this default; true and 1 enable, all other strings disable.'
  ),
  SMTP_USER: raw.describe('SMTP login. Default: unset.'),
};
