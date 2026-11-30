import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { setUploadHeaders } from '../uploadHeaders.js';

/**
 * User-uploaded files are served from the app's own origin, so anything the
 * browser is willing to execute there runs with the app's privileges. Three
 * headers stop that, and they are set through `setHeaders`.
 *
 * @fastify/static v10 changed what that callback receives — a Fastify reply
 * where v9 passed the raw Node response — so `res.setHeader` became
 * `reply.header`. Nothing failed loudly when the API moved; the headers would
 * simply have stopped being written. This pins the callback the app registers
 * against the real plugin.
 */
describe('uploaded file headers', () => {
  it('forbids sniffing, execution and rendering as an active document', async () => {
    const root = mkdtempSync(path.join(tmpdir(), 'routly-uploads-'));
    writeFileSync(path.join(root, 'note.txt'), 'hello');

    const app = Fastify();
    await app.register(fastifyStatic, {
      root,
      prefix: '/uploads/',
      decorateReply: false,
      setHeaders: setUploadHeaders,
    });

    const response = await app.inject({ method: 'GET', url: '/uploads/note.txt' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toBe("default-src 'none'; sandbox");
    expect(response.headers['content-disposition']).toBe('inline');

    await app.close();
  });
});
