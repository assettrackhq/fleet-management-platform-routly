import { createReadStream, promises as fs } from 'node:fs';
import path from 'node:path';
import { config } from '../../config/env.js';
import type { AttachmentStorage, StoredFile } from './index.js';

/**
 * The local-disk backend.
 *
 * Root defaults to `<cwd>/storage` (`/app/storage` in the image), outside the
 * public `/uploads` tree, or `STORAGE_DIR` when set. Production mounts the
 * `backend_storage` volume there (deploy/docker-compose*.yml) — without it
 * every receipt is lost with the container. The 10 MB ceiling on a file
 * is enforced at the route, which is the only place that sees the upload
 * before it lands here.
 */

function resolveStorageDir(): string {
  return config.STORAGE_DIR ?? path.join(process.cwd(), 'storage');
}

async function assertInside(root: string, key: string): Promise<string> {
  const full = path.resolve(root, key);
  if (full !== root && !full.startsWith(`${root}${path.sep}`)) {
    throw new Error('Storage key escapes its directory');
  }
  return full;
}

export function localAttachmentStorage(root: string = resolveStorageDir()): AttachmentStorage {
  return {
    async put(key: string, data: Buffer, _mimeType: string): Promise<void> {
      const full = await assertInside(root, key);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, data);
    },

    async open(key: string): Promise<StoredFile | null> {
      const full = await assertInside(root, key);
      let sizeBytes: number;
      try {
        sizeBytes = (await fs.stat(full)).size;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
      return {
        stream: createReadStream(full),
        sizeBytes,
        mimeType: await detectMime(full),
      };
    },

    async remove(key: string): Promise<void> {
      const full = await assertInside(root, key);
      try {
        await fs.unlink(full);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    },
  };
}

const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPEG = [0xff, 0xd8, 0xff];
const PDF = [0x25, 0x50, 0x44, 0x46];

/** What the file is, from its signature — never from its name. */
export function sniffMime(
  buffer: Buffer
): 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic' | null {
  const startsWith = (sig: number[]): boolean =>
    buffer.length >= sig.length && sig.every((byte, i) => buffer[i] === byte);
  if (startsWith(PDF)) return 'application/pdf';
  if (startsWith(JPEG)) return 'image/jpeg';
  if (startsWith(PNG)) return 'image/png';
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buffer.toString('ascii', 8, 12);
    if (['heic', 'heix', 'hevc', 'heim', 'heis', 'hevm', 'hevs', 'mif1'].includes(brand)) {
      return 'image/heic';
    }
  }
  return null;
}

type SniffedMime = NonNullable<ReturnType<typeof sniffMime>>;

const EXTENSIONS: Record<SniffedMime, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
};

/**
 * The stored file's extension, from what the bytes are. The client's name is
 * kept for the download, but `invoice.pdf.exe` or a name with no dot at all
 * never decides what sits on the disk.
 */
export function extensionFor(mimeType: SniffedMime): string {
  return EXTENSIONS[mimeType];
}

async function detectMime(full: string): Promise<string> {
  const handle = await fs.open(full, 'r');
  try {
    const { buffer } = await handle.read(Buffer.alloc(16), 0, 16, 0);
    return sniffMime(buffer) ?? 'application/octet-stream';
  } finally {
    await handle.close();
  }
}
