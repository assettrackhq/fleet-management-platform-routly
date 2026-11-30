import nodemailer, { type Transporter } from 'nodemailer';
import type { EmailConfig } from './config.js';
import type { MailTransport, SendMailArgs, SendThrottle } from './NotificationMailer.js';

/** SMTP transport. Connections are pooled so a burst of alerts is one session. */
export function createSmtpTransport(config: EmailConfig): MailTransport {
  const transporter: Transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    pool: true,
    maxConnections: 2,
    auth: config.user ? { user: config.user, pass: config.password } : undefined,
  });

  return {
    async send(args: SendMailArgs): Promise<void> {
      await transporter.sendMail({
        from: config.from,
        to: args.to,
        subject: args.subject,
        text: args.text,
        html: args.html,
      });
    },
  };
}

interface RedisLike {
  set(
    key: string,
    value: string,
    mode: 'EX',
    seconds: number,
    condition: 'NX'
  ): Promise<string | null>;
}

/**
 * Throttle backed by Redis.
 *
 * A `SET key … NX EX` succeeds only for whoever gets there first and expires on
 * its own, which is exactly the semantics wanted: the first alert in the window
 * goes out, the rest are dropped, and no cleanup is needed. Sharing Redis means
 * two backend instances cannot each send their own copy.
 */
export function createRedisThrottle(redis: RedisLike, prefix = 'notify:email'): SendThrottle {
  return {
    async claim(key: string, windowSeconds: number): Promise<boolean> {
      const result = await redis.set(`${prefix}:${key}`, '1', 'EX', windowSeconds, 'NX');
      return result === 'OK';
    },
  };
}

/** Fallback when Redis is unavailable — per-process, but better than nothing. */
export function createMemoryThrottle(now: () => number = Date.now): SendThrottle {
  const sentAt = new Map<string, number>();

  return {
    async claim(key: string, windowSeconds: number): Promise<boolean> {
      const last = sentAt.get(key);
      const current = now();
      if (last !== undefined && current - last < windowSeconds * 1000) return false;
      sentAt.set(key, current);
      return true;
    },
  };
}
