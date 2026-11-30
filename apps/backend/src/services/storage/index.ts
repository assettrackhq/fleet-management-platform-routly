/**
 * Private file storage.
 *
 * Receipts and work orders are not logos: they must never sit under the
 * public `/uploads` prefix, so they live in a separate directory and leave
 * it only through an authorised streaming route. The interface is the seam —
 * an S3-compatible backend later slots in here without touching a route.
 */
import type { Readable } from 'node:stream';

export interface StoredFile {
  stream: Readable;
  sizeBytes: number;
  mimeType: string;
}

export interface AttachmentStorage {
  put(key: string, data: Buffer, mimeType: string): Promise<void>;
  open(key: string): Promise<StoredFile | null>;
  remove(key: string): Promise<void>;
}

/** `org/<orgId>/maintenance/<attachmentId><ext>` — opaque, tenant-scoped. */
export function storageKeyFor(
  organizationId: string,
  attachmentId: string,
  extension: string
): string {
  const ext = extension.startsWith('.') ? extension.toLowerCase() : `.${extension.toLowerCase()}`;
  return `org/${organizationId}/maintenance/${attachmentId}${ext}`;
}

/**
 * Removes the files behind rows that are already gone; answers the keys that
 * could not be removed, for the caller to log.
 *
 * The database cascades a record's attachment rows away but cannot touch the
 * disk, so every hard delete of a record — single, bulk, or through its vehicle
 * — collects the keys first and calls this after the commit. After, not
 * before: a rolled-back delete must not leave rows pointing at nothing. A
 * failure here leaves an orphan file, never a broken row, which is why it is
 * best-effort. (Organisations are never hard-deleted by the application.)
 */
export async function removeStoredFiles(
  storage: AttachmentStorage,
  keys: readonly string[]
): Promise<Array<{ key: string; error: unknown }>> {
  const results = await Promise.allSettled(keys.map((key) => storage.remove(key)));
  return results.flatMap((result, index) =>
    result.status === 'rejected' ? [{ key: keys[index], error: result.reason }] : []
  );
}

export { extensionFor, localAttachmentStorage, sniffMime } from './local.js';
export {
  jobFileKey,
  putJsonGz,
  readJsonGz,
  removeObjects,
  reportResultKey,
} from './objects.js';
