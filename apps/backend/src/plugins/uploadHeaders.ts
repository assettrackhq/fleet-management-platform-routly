import type { FastifyReply } from 'fastify';

/**
 * Hardens user-uploaded content: forbid sniffing and active content, and stop
 * anything from executing in the app origin (defense-in-depth vs stored XSS).
 *
 * @fastify/static v10 hands its `setHeaders` callback a Fastify reply where v9
 * passed the raw Node response, so `header()` replaces `setHeader()`. Casting
 * the type away instead would have left these three headers silently unset.
 */
export function setUploadHeaders(reply: FastifyReply): void {
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('Content-Security-Policy', "default-src 'none'; sandbox");
  reply.header('Content-Disposition', 'inline');
}
