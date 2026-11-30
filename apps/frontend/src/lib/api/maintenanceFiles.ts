import type { MaintenanceAttachment } from './maintenance';
import type { RecordFilters } from './maintenanceRecords';
import { apiUrl, authFetch, SLOW_REQUEST_TIMEOUT_MS } from './transport';

export type RecordExportFormat = 'csv' | 'xlsx' | 'pdf';

/**
 * The list's filters plus the order it asks for. The order is a key from the
 * journal's whitelist (the caller has already been through the route's
 * validator), carried as text because it goes straight into the query.
 */
type RecordExportFilters = Omit<RecordFilters, 'limit' | 'offset'> & {
  format: RecordExportFormat;
  attachments?: boolean;
  sort?: string;
  dir?: string;
};

/**
 * The journal as a file, with the current filters.
 *
 * A GET with the filters in the query, like the backend route reads them —
 * the file covers what the screen shows. `attachments` rides along only for
 * PDF, where the receipts are appended behind the journal table.
 */
export async function exportMaintenanceRecords(filters: RecordExportFilters): Promise<Blob> {
  const query = new URLSearchParams();
  if (filters.vehicleId) query.set('vehicleId', filters.vehicleId);
  if (filters.planId) query.set('planId', filters.planId);
  if (filters.vendor) query.set('vendor', filters.vendor);
  if (filters.from) query.set('from', filters.from);
  if (filters.to) query.set('to', filters.to);
  // The file holds the rows in the order the journal shows them.
  if (filters.sort) query.set('sort', filters.sort);
  if (filters.dir) query.set('dir', filters.dir);
  query.set('format', filters.format);
  if (filters.attachments && filters.format === 'pdf') query.set('attachments', 'true');
  // Merging the receipts into the PDF takes as long as the receipts are big.
  const response = await authFetch(apiUrl(`/v1/maintenance/records/export?${query}`), {
    ...(query.has('attachments') ? { timeoutMs: SLOW_REQUEST_TIMEOUT_MS } : {}),
  });
  if (!response.ok) throw new Error(`Export failed with status ${response.status}`);
  return response.blob();
}

/**
 * Receipts and work orders on a record.
 *
 * Multipart, so plain fetch rather than the JSON SDK call — the OpenAPI body
 * for the route carries no shape to type against.
 */
export async function uploadRecordAttachments(
  recordId: string,
  files: File[]
): Promise<MaintenanceAttachment[]> {
  const form = new FormData();
  for (const file of files) form.append('file', file, file.name);
  const response = await authFetch(apiUrl(`/v1/maintenance/records/${recordId}/attachments`), {
    method: 'POST',
    body: form,
    timeoutMs: SLOW_REQUEST_TIMEOUT_MS,
  });
  if (!response.ok) throw new Error(`Attachment upload failed with status ${response.status}`);
  const body = (await response.json()) as { data: MaintenanceAttachment[] };
  return body.data;
}

export async function deleteRecordAttachment(
  recordId: string,
  attachmentId: string
): Promise<void> {
  const response = await authFetch(
    apiUrl(`/v1/maintenance/records/${recordId}/attachments/${attachmentId}`),
    { method: 'DELETE' }
  );
  if (!response.ok) throw new Error(`Attachment delete failed with status ${response.status}`);
}

/**
 * One receipt's bytes. Fetched with the session's Bearer token, not linked:
 * the API authenticates by header only, so a plain link would answer 401.
 */
export async function getRecordAttachment(recordId: string, attachmentId: string): Promise<Blob> {
  const response = await authFetch(
    apiUrl(`/v1/maintenance/records/${recordId}/attachments/${attachmentId}`),
    { timeoutMs: SLOW_REQUEST_TIMEOUT_MS }
  );
  if (!response.ok) throw new Error(`Attachment download failed with status ${response.status}`);
  return response.blob();
}
