import { HttpResponse, http } from 'msw';
import { fixtureUuid } from '../../fixtureUuid';
import { json, qp } from '../support';
import { records } from './data';
import { orderRecords } from './recordOrder';

const EXPORT_TYPES: Record<string, string> = {
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

/** The papers on a record, and the journal as a download. */
export const fileHandlers = [
  http.post('*/v1/maintenance/records/:id/attachments', ({ params }) => {
    const record = records.find((row) => row.id === params.id);
    if (!record) return new HttpResponse(null, { status: 404 });
    const attachment = {
      id: fixtureUuid(`matt_${Date.now()}`),
      fileName: 'invoice.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 102_400,
      createdAt: new Date().toISOString(),
    };
    record.attachments.push(attachment);
    return json({ data: [attachment] }, { status: 201 });
  }),

  http.get('*/v1/maintenance/records/:id/attachments/:attachmentId', ({ params }) => {
    const record = records.find((row) => row.id === params.id);
    const attachment = record?.attachments.find((row) => row.id === params.attachmentId);
    if (!attachment) return new HttpResponse(null, { status: 404 });
    return new HttpResponse('%PDF-1.4 demo', {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${attachment.fileName}"`,
      },
    });
  }),

  http.delete('*/v1/maintenance/records/:id/attachments/:attachmentId', ({ params }) => {
    const record = records.find((row) => row.id === params.id);
    if (!record) return new HttpResponse(null, { status: 404 });
    const index = record.attachments.findIndex((row) => row.id === params.attachmentId);
    if (index === -1) return new HttpResponse(null, { status: 404 });
    record.attachments.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  // A file, as the backend answers: the format's own content type and a
  // download name, not a JSON-encoded string.
  http.get('*/v1/maintenance/records/export', ({ request }) => {
    const format = new URL(request.url).searchParams.get('format') ?? 'xlsx';
    const type = EXPORT_TYPES[format] ?? EXPORT_TYPES.xlsx;
    // The file holds the rows in the order the journal shows them.
    const ordered = orderRecords(
      records,
      qp(request, 'sort') ?? 'performedAt',
      qp(request, 'dir') ?? 'desc'
    );
    const rows = ordered.map((row) => `"${row.performedAt}";"${row.name}";"${row.cost ?? ''}"`);
    // The demo cannot build a workbook; the CSV is real, the others a stub.
    const body =
      format === 'csv'
        ? ['"Date";"Service";"Cost"', ...rows].join('\n')
        : format === 'pdf'
          ? '%PDF-1.4 demo'
          : 'demo workbook';
    return new HttpResponse(body, {
      headers: {
        'Content-Type': type,
        'Content-Disposition': `attachment; filename="maintenance-journal.${format}"`,
      },
    });
  }),
];
