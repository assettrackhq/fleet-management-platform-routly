import type { FastifyReply } from 'fastify';
import type { DoneRecord } from './store.js';

/**
 * What of a response is kept for replay.
 *
 * The body, as the bytes that were sent, and the headers a client acts on:
 * the media type, a download's file name, and the `Location` of what a POST
 * created. A body over 1 MB, or one still being streamed (file exports), is not
 * kept at all — that would turn Redis into a file store — and the key is given
 * back so a retry simply runs again.
 */

const MAX_KEPT_BYTES = 1024 * 1024;
const KEPT_HEADERS = ['content-type', 'content-disposition', 'location'];

/** The answer as it can be kept, or null when it should not be. */
export function keepable(payload: unknown): Pick<DoneRecord, 'body' | 'encoding'> | null {
  if (payload === null || payload === undefined) return { body: '', encoding: 'utf8' };
  if (typeof payload === 'string') {
    return Buffer.byteLength(payload) <= MAX_KEPT_BYTES
      ? { body: payload, encoding: 'utf8' }
      : null;
  }
  if (Buffer.isBuffer(payload) && payload.length <= MAX_KEPT_BYTES) {
    return { body: payload.toString('base64'), encoding: 'base64' };
  }
  return null;
}

export function keptHeaders(reply: FastifyReply): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const name of KEPT_HEADERS) {
    const value = reply.getHeader(name);
    if (value !== undefined) headers[name] = String(value);
  }
  return headers;
}
