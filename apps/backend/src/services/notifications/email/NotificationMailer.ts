import type { FastifyBaseLogger } from 'fastify';
import type { EmailConfig } from './config.js';
import {
  buildHtmlBody,
  buildSubject,
  buildTextBody,
  type MailableNotification,
} from './message.js';

/**
 * Sends notification email.
 *
 * In-app notifications only reach someone who happens to have the tab open, so
 * a fuel drain at three in the morning was seen by nobody. This is the path out
 * of the browser. It is off unless SMTP is configured, and it never blocks
 * ingestion: a mail server being slow or down must not hold up telemetry.
 */

export interface SendMailArgs {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** The bit that actually talks to a mail server; swapped out in tests. */
export interface MailTransport {
  send(args: SendMailArgs): Promise<void>;
}

/**
 * Remembers who was written to recently, so one noisy vehicle cannot bury a
 * recipient. Backed by Redis in production so the limit holds across instances.
 */
export interface SendThrottle {
  /** True when this recipient/category pair may be written to now. */
  claim(key: string, windowSeconds: number): Promise<boolean>;
}

export interface Recipient {
  email: string;
  /** Preference category the notifications belong to, e.g. `fuel`. */
  category: string;
  notifications: MailableNotification[];
}

export class NotificationMailer {
  constructor(
    private readonly config: EmailConfig,
    private readonly transport: MailTransport,
    private readonly throttle: SendThrottle,
    private readonly logger?: FastifyBaseLogger
  ) {}

  /**
   * Delivers one message per recipient and category, collapsing everything that
   * arrived together into a single email.
   *
   * Returns how many were sent. Failures are logged and swallowed: a bounced
   * notification must never surface as an ingestion error, and the in-app
   * notification has already been written either way.
   */
  async send(recipients: Recipient[]): Promise<number> {
    let sent = 0;

    for (const recipient of recipients) {
      if (recipient.notifications.length === 0) continue;

      const key = `${recipient.email}:${recipient.category}`;
      let allowed: boolean;
      try {
        allowed = await this.throttle.claim(key, this.config.throttleSeconds);
      } catch (error) {
        // A throttle we cannot read is not a reason to spam; skip this round.
        this.logger?.warn({ error, key }, 'Notification email throttle unavailable');
        continue;
      }
      if (!allowed) continue;

      // Most severe first, so the subject line reflects the worst of it.
      const ordered = [...recipient.notifications].sort(
        (a, b) => severityRank(b.severity) - severityRank(a.severity)
      );

      try {
        await this.transport.send({
          to: recipient.email,
          subject: buildSubject(ordered),
          text: buildTextBody(ordered, this.config.appUrl),
          html: buildHtmlBody(ordered, this.config.appUrl),
        });
        sent += 1;
      } catch (error) {
        this.logger?.warn(
          { error, to: recipient.email, category: recipient.category },
          'Failed to send notification email'
        );
      }
    }

    return sent;
  }
}

function severityRank(severity: MailableNotification['severity']): number {
  if (severity === 'CRITICAL') return 2;
  if (severity === 'WARNING') return 1;
  return 0;
}
