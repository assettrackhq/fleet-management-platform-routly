import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { readEmailConfig } from '../services/notifications/email/config.js';
import { NotificationMailer } from '../services/notifications/email/NotificationMailer.js';
import {
  createMemoryThrottle,
  createRedisThrottle,
  createSmtpTransport,
} from '../services/notifications/email/transport.js';

/**
 * Registers the notification mailer, if SMTP is configured.
 *
 * Leaving it unconfigured is a supported way to run Routly — the decorator is
 * simply absent and callers skip the send. That keeps a self-hoster with no
 * mail server from seeing errors for a feature they have not asked for.
 */
async function mailerPlugin(fastify: FastifyInstance) {
  const config = readEmailConfig();

  if (!config) {
    fastify.log.info(
      'SMTP is not configured (SMTP_HOST/SMTP_FROM); notification email is disabled'
    );
    return;
  }

  // Redis keeps the rate limit shared, so two instances cannot each send their
  // own copy of the same alert. Without it the limit is per-process.
  const throttle = fastify.redis
    ? createRedisThrottle(fastify.redis as never)
    : createMemoryThrottle();

  if (!fastify.redis) {
    fastify.log.warn('Redis unavailable; notification email rate limit is per-process only');
  }

  const mailer = new NotificationMailer(config, createSmtpTransport(config), throttle, fastify.log);

  fastify.decorate('mailer', mailer);
  fastify.log.info(
    { host: config.host, port: config.port, throttleSeconds: config.throttleSeconds },
    'Notification email enabled'
  );
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Absent when SMTP is not configured. */
    mailer?: NotificationMailer;
  }
}

export default fp(mailerPlugin, { name: 'mailer', dependencies: [] });
