import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireManager, requireOrganizationId } from '../../plugins/tenant.js';
import { getBrandingSettings } from '../../services/branding.js';
import { buildCsv } from '../../services/export/csv.js';
import { buildExcel } from '../../services/export/excel.js';
import { getLogoAsBase64 } from '../../services/logoUpload.js';
import { authorNames, countRecords, recordsForExport } from '../../services/maintenance/journal.js';
import { appendAttachments } from '../../services/maintenance/receiptsPdf.js';
import { exportTableToPdf } from '../../services/pdf/exporter.js';
import { badRequest } from '../../utils/httpErrors.js';
import { COLUMNS, csvCell, XLSX } from './export.format.js';
import { presentRecord } from './present.js';
import { buildRecordWhere } from './records.helpers.js';
import { recordOrderBy } from './records.sort.js';
import { EXPORT_MAX_ROWS, EXPORT_MAX_ROWS_PDF, exportQuery } from './schemas.journal.js';

/**
 * The journal as a file, with the current filters.
 *
 * CSV and XLSX share the generic builders; PDF uses the shared table
 * exporter so branding, fonts and the Cyrillic table come from the same
 * code as every other PDF in the system. (The scheduled MAINTENANCE report
 * type is separate; this route answers the download button.)
 */

export default async function maintenanceExportRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/maintenance/records/export',
    {
      schema: {
        ...requestSchemas({ query: exportQuery }),
        operationId: 'exportMaintenanceRecords',
        summary: 'Export maintenance records as CSV, XLSX or PDF',
        description:
          'Downloads the service history matching the same filters and order as listMaintenanceRecords as XLSX (the default), CSV or a branded PDF table: date, vehicle, plate, performer, service, odometer (km), engine hours, cost, currency, vendor and notes. ' +
          `At most ${EXPORT_MAX_ROWS} records (${EXPORT_MAX_ROWS_PDF} as PDF); a larger selection is refused with 400. ` +
          "With attachments=true a PDF also carries the records' PDF receipts after the table, newest work first, at most 200 files and 50 MB (a receipt that does not fit is left out); that requires MANAGER role or above (403 otherwise). " +
          'Limited to vehicles the caller may access. The response is binary or text, not JSON.',
        tags: ['maintenance'],
        // A file, documented as one: each format under its own media type,
        // so a client generated from the spec does not try to parse JSON.
        response: {
          200: {
            description: 'Journal file download (csv, xlsx or pdf)',
            content: {
              'text/csv': { schema: { type: 'string' } },
              [XLSX]: { schema: { type: 'string', format: 'binary' } },
              'application/pdf': { schema: { type: 'string', format: 'binary' } },
            },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = exportQuery.parse(request.query);
      // The receipts are the expensive part of the export — up to 50 MB read
      // and re-laid page by page — so they are a manager's call, decided
      // before any of it starts. The plain journal stays open to every role.
      const withAttachments = query.format === 'pdf' && query.attachments === true;
      if (withAttachments) await requireManager(request, reply);

      // Counted before anything is loaded: the export holds every row in
      // memory and a PDF lays out every one of them, so the ceiling is a 400
      // that says to narrow the filters, not a file that silently stops.
      const scoped = await buildRecordWhere(fastify, request, organizationId, query);
      const cap = query.format === 'pdf' ? EXPORT_MAX_ROWS_PDF : EXPORT_MAX_ROWS;
      if (!('empty' in scoped)) {
        const total = await countRecords(fastify, scoped.where);
        if (total > cap) {
          badRequest(`${total} records match; narrow the filters to ${cap} or fewer to export`);
        }
      }
      const rows =
        'empty' in scoped
          ? []
          : await recordsForExport(
              fastify,
              scoped.where,
              recordOrderBy(query.sort, query.dir),
              cap
            );
      const authorOf = await authorNames(
        fastify,
        rows.map((row) => row.createdById).filter((id): id is string => id !== null)
      );

      const presented = rows.map((row) => presentRecord(row));
      const table = presented.map((row, index) => ({
        performedAt: row.performedAt,
        vehicleName: row.vehicle?.name ?? '',
        plateNumber: row.vehicle?.plateNumber ?? '',
        performer: authorOf.get(rows[index].createdById ?? '') ?? '',
        name: row.name,
        odometerKm: row.odometerKm ?? '',
        engineHours: row.engineHours ?? '',
        cost: row.cost ?? '',
        currency: row.currency,
        vendor: row.vendor ?? '',
        notes: row.notes ?? '',
      }));

      const timestamp = new Date().toISOString().slice(0, 10);
      const filename = `maintenance-journal-${timestamp}.${query.format}`;

      if (query.format === 'csv') {
        return reply
          .header('Content-Type', 'text/csv; charset=utf-8')
          .header('Content-Disposition', `attachment; filename="${filename}"`)
          .send(buildCsv(table, COLUMNS, { escapeCell: csvCell }));
      }

      if (query.format === 'xlsx') {
        const buffer = await buildExcel(table, COLUMNS, {
          sheetName: 'Service history',
          headerFillArgb: 'FF4472C4',
        });
        return reply
          .header('Content-Type', XLSX)
          .header('Content-Disposition', `attachment; filename="${filename}"`)
          .send(buffer);
      }

      const branding = await getBrandingSettings(fastify, organizationId);
      const logoBase64 = branding.logoUrl ? await getLogoAsBase64(branding.logoUrl) : null;
      let buffer = await exportTableToPdf(
        'Service history',
        COLUMNS.map((col) => ({ label: col.label })),
        table.map((row) =>
          COLUMNS.map((col) => {
            const value = row[col.key as keyof typeof row];
            return value instanceof Date
              ? value.toISOString().replace('T', ' ').slice(0, 19)
              : String(value ?? '');
          })
        ),
        { ...branding, logoBase64 }
      );

      // Append the records' PDF attachments: the journal plus the
      // receipts behind it, in one file. Bounded — a decade of invoices
      // must not OOM the export.
      if (withAttachments) {
        buffer = await appendAttachments(
          fastify,
          organizationId,
          rows.map((row) => row.id),
          buffer
        );
      }

      return reply
        .header('Content-Type', 'application/pdf')
        .header('Content-Disposition', `attachment; filename="${filename}"`)
        .send(buffer);
    }
  );
}
