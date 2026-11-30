import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { localAttachmentStorage, sniffMime } from '../index.js';

describe('sniffMime', () => {
  it('reads signatures, not names', () => {
    expect(sniffMime(Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe('application/pdf');
    expect(sniffMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d]))).toBe('image/png');
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);
    expect(sniffMime(webp)).toBe('image/webp');
    const heic = Buffer.concat([Buffer.alloc(4), Buffer.from('ftypheic')]);
    expect(sniffMime(heic)).toBe('image/heic');
    expect(sniffMime(Buffer.from('MZ'))).toBeNull();
  });
});

describe('localAttachmentStorage', () => {
  let dir = '';
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('round-trips a file and refuses to leave its root', async () => {
    dir = mkdtempSync(join(tmpdir(), 'storage-test-'));
    const storage = localAttachmentStorage(dir);
    await storage.put('org/a/maintenance/x.pdf', Buffer.from('%PDF-1.4 hi'), 'application/pdf');

    const stored = await storage.open('org/a/maintenance/x.pdf');
    expect(stored?.sizeBytes).toBe(11);
    expect(stored?.mimeType).toBe('application/pdf');
    await new Promise<void>((resolve, reject) => {
      const chunks: Buffer[] = [];
      stored!.stream.on('data', (chunk: Buffer) => chunks.push(chunk));
      stored!.stream.on('end', () => {
        expect(Buffer.concat(chunks).toString()).toBe('%PDF-1.4 hi');
        resolve();
      });
      stored!.stream.on('error', reject);
    });

    await expect(storage.open('missing.pdf')).resolves.toBeNull();
    await expect(storage.put('../escape.pdf', Buffer.from('x'), 'text/plain')).rejects.toThrow();
    await storage.remove('org/a/maintenance/x.pdf');
    await expect(storage.open('org/a/maintenance/x.pdf')).resolves.toBeNull();
  });
});
