import type { Readable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import { PDFDocument } from 'pdf-lib';
import { localAttachmentStorage } from '../storage/index.js';

/** At most this many attachment bytes ride along with the journal. */
const MAX_APPEND_BYTES = 50 * 1024 * 1024;
/** And at most this many files: a page copy per receipt is CPU, not just memory. */
const MAX_APPEND_FILES = 200;

interface Candidate {
  storageKey: string;
  sizeBytes: number;
}

/**
 * The receipts that fit, decided on the stored sizes before a byte is read.
 * One that would cross the byte budget is passed over rather than ending the
 * run, so a single scanned 40 MB invoice does not cost the fleet every
 * smaller receipt after it.
 */
export function withinBudget<T extends Candidate>(
  candidates: T[],
  maxBytes = MAX_APPEND_BYTES,
  maxFiles = MAX_APPEND_FILES
): T[] {
  const picked: T[] = [];
  let bytes = 0;
  for (const candidate of candidates) {
    if (picked.length >= maxFiles) break;
    if (bytes + candidate.sizeBytes > maxBytes) continue;
    bytes += candidate.sizeBytes;
    picked.push(candidate);
  }
  return picked;
}

/**
 * The journal plus the donors' pages, in one file. Donors arrive one at a
 * time, so only the document being built and the current receipt are held.
 * Pure over buffers, so the merge itself is unit-testable without HTTP.
 */
export async function mergePdfs(
  journal: Buffer,
  donors: Iterable<Buffer> | AsyncIterable<Buffer>
): Promise<Buffer> {
  const doc = await PDFDocument.load(journal);
  for await (const bytes of donors) {
    try {
      const donor = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const pages = await doc.copyPages(donor, donor.getPageIndices());
      for (const page of pages) doc.addPage(page);
    } catch {
      // A corrupt receipt must not sink the journal: its pages stay out.
    }
  }
  return Buffer.from(await doc.save());
}

/**
 * The file, or null once it outgrows the size the database holds for it —
 * the budget was spent on that number, so a file swapped on disk does not
 * get to spend more.
 */
async function readUpTo(stream: Readable, limit: number): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of stream) {
    length += (chunk as Buffer).length;
    if (length > limit) {
      stream.destroy();
      return null;
    }
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

async function* readEach(candidates: Candidate[]): AsyncGenerator<Buffer> {
  const storage = localAttachmentStorage();
  for (const candidate of candidates) {
    const stored = await storage.open(candidate.storageKey);
    if (!stored) continue;
    const bytes = await readUpTo(stored.stream, candidate.sizeBytes);
    if (bytes) yield bytes;
  }
}

/**
 * The records' PDF receipts after the journal, in the journal's own order —
 * newest work first, then each record's files as they were uploaded — so the
 * same export gives the same file twice.
 */
export async function appendAttachments(
  fastify: FastifyInstance,
  organizationId: string,
  recordIds: string[],
  journal: Buffer
): Promise<Buffer> {
  const attachments = await fastify.prisma.maintenanceAttachment.findMany({
    where: { recordId: { in: recordIds }, organizationId, mimeType: 'application/pdf' },
    select: { storageKey: true, sizeBytes: true },
    orderBy: [
      { record: { performedAt: 'desc' } },
      { record: { createdAt: 'desc' } },
      { createdAt: 'asc' },
      { id: 'asc' },
    ],
  });
  return mergePdfs(journal, readEach(withinBudget(attachments)));
}
