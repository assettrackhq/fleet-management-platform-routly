import path from 'node:path';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { type AttachmentStorage, removeStoredFiles } from './index.js';

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

/**
 * Keys for the bulky payloads kept out of Postgres rows: a
 * job's file and a report run's result. Tenant-scoped and opaque, like the
 * maintenance attachments beside them.
 */
export function jobFileKey(organizationId: string, jobId: string, fileName: string): string {
  const extension = path
    .extname(fileName)
    .toLowerCase()
    .replace(/[^.a-z0-9]/g, '');
  return `org/${organizationId}/jobs/${jobId}${extension}`;
}

export function reportResultKey(organizationId: string, runId: string): string {
  return `org/${organizationId}/reports/${runId}.json.gz`;
}

export async function putJsonGz(
  storage: AttachmentStorage,
  key: string,
  value: unknown
): Promise<void> {
  await storage.put(
    key,
    await gzipAsync(Buffer.from(JSON.stringify(value), 'utf8')),
    'application/gzip'
  );
}

/** The parsed JSON behind a key, or null when the object is gone. */
export async function readJsonGz(storage: AttachmentStorage, key: string): Promise<unknown> {
  const file = await storage.open(key);
  if (!file) return null;
  const chunks: Buffer[] = [];
  for await (const chunk of file.stream) chunks.push(Buffer.from(chunk as Uint8Array));
  return JSON.parse((await gunzipAsync(Buffer.concat(chunks))).toString('utf8'));
}

/** Best-effort removal after the rows are gone or no longer point at the objects. */
export async function removeObjects(
  storage: AttachmentStorage,
  keys: ReadonlyArray<string | null>
): Promise<void> {
  await removeStoredFiles(
    storage,
    keys.filter((key): key is string => !!key)
  );
}
