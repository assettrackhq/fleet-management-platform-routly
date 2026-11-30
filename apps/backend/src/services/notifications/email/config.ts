import { config } from '../../../config/env.js';
import { smtpBoolean, smtpInteger } from '../../../config/parsers.js';
/**
 * SMTP settings for outbound notification email.
 *
 * Deliberately plain SMTP rather than a hosted API: Routly is meant to be
 * self-hosted, and an operator running it on their own hardware should not have
 * to open an account with a third party to be told their fuel is being siphoned.
 *
 * Absent configuration is a valid state, not an error — email is simply off,
 * and in-app notifications carry on as before.
 */
export interface EmailConfig {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  password?: string;
  from: string;
  /** Base URL used to link back into the app from a message. */
  appUrl: string;
  /**
   * Minimum gap between messages to one person about one category. Without it a
   * fleet producing seventy harsh-driving events in a day would send seventy
   * emails, and the recipient would filter the lot into a folder they never
   * open — which is worse than sending nothing.
   */
  throttleSeconds: number;
}

/**
 * Reads the configuration, returning null when email is not set up.
 *
 * `SMTP_HOST` is what turns the feature on; everything else has a sensible
 * default. Port 465 implies an implicit TLS connection, which is the usual
 * convention and saves the operator one more thing to get right.
 */
export function readEmailConfig(env?: NodeJS.ProcessEnv): EmailConfig | null {
  const values =
    env === undefined
      ? config
      : {
          SMTP_HOST: env.SMTP_HOST,
          SMTP_FROM: env.SMTP_FROM,
          SMTP_USER: env.SMTP_USER,
          SMTP_PASSWORD: env.SMTP_PASSWORD,
          BETTER_AUTH_URL: env.BETTER_AUTH_URL,
          APP_URL: env.APP_URL,
          SMTP_PORT: smtpInteger(587).parse(env.SMTP_PORT),
          SMTP_SECURE: smtpBoolean.parse(env.SMTP_SECURE),
          NOTIFY_EMAIL_THROTTLE_SECONDS: smtpInteger(900).parse(env.NOTIFY_EMAIL_THROTTLE_SECONDS),
        };
  const host = values.SMTP_HOST?.trim();
  if (!host) return null;

  const port = values.SMTP_PORT;
  const from = values.SMTP_FROM?.trim() || values.SMTP_USER?.trim();
  if (!from) return null;

  return {
    host,
    port,
    secure: values.SMTP_SECURE ?? port === 465,
    user: values.SMTP_USER?.trim() || undefined,
    password: values.SMTP_PASSWORD || undefined,
    from,
    appUrl: (values.BETTER_AUTH_URL || values.APP_URL || '').replace(/\/+$/, ''),
    throttleSeconds: values.NOTIFY_EMAIL_THROTTLE_SECONDS,
  };
}
