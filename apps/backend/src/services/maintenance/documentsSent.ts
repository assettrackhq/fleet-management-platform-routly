import type { FastifyInstance } from 'fastify';
import { alertTypeOf, type DueDocument } from './documentsDue.js';

/**
 * Which document warnings already went out, kept in their own table
 * (`MaintenanceDocumentAlert`): a Notification row is not written when nobody
 * has in-app maintenance alerts on, may be deleted by its reader and is
 * pruned by retention, and a dedupe read from those let the email and the
 * webhook fire again every morning.
 *
 * The key is the document, the band and the date, so an unchanged date stays
 * quiet, crossing from expiring to expired is said once more, and an edited
 * date re-arms the warning.
 */

const sentKey = (organizationId: string, documentKey: string, type: string, expiry: Date) =>
  `${organizationId}|${documentKey}|${type}|${expiry.toISOString()}`;

/** The documents nobody has been warned about at this date and band. */
export async function unsent(fastify: FastifyInstance, due: DueDocument[]): Promise<DueDocument[]> {
  if (due.length === 0) return [];
  // Only the candidates' rows, by the unique index's leading columns.
  const sent = await fastify.prisma.maintenanceDocumentAlert.findMany({
    where: {
      organizationId: { in: [...new Set(due.map((doc) => doc.organizationId))] },
      documentKey: { in: [...new Set(due.map((doc) => doc.key))] },
    },
    select: { organizationId: true, documentKey: true, type: true, expiry: true },
  });
  const seen = new Set(
    sent.map((row) => sentKey(row.organizationId, row.documentKey, row.type, row.expiry))
  );
  return due.filter(
    (doc) => !seen.has(sentKey(doc.organizationId, doc.key, alertTypeOf(doc), doc.expiry))
  );
}

/**
 * Marks the warnings sent. Written whether or not anyone received one — no
 * recipient today is not a reason to fire the webhook again tomorrow.
 */
export async function markSent(fastify: FastifyInstance, docs: DueDocument[]): Promise<void> {
  if (docs.length === 0) return;
  await fastify.prisma.maintenanceDocumentAlert.createMany({
    data: docs.map((doc) => ({
      organizationId: doc.organizationId,
      documentKey: doc.key,
      type: alertTypeOf(doc),
      expiry: doc.expiry,
    })),
    skipDuplicates: true,
  });
}
