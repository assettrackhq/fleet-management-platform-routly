import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type {
  CompleteMaintenancePlan,
  LogMaintenanceRecord,
  MaintenanceAttachment,
  MaintenanceCostsParams,
  MaintenanceRecordsParams,
  MaintenanceUpload,
  UpdateMaintenanceRecord,
  VehiclePlansParams,
} from '@/types';
import { sdk } from './client';

/** Maintenance plans, journal, and attachments over the typed SDK. */
export const maintenanceApi = {
  async getSummary(params?: { attentionLimit?: number; recentLimit?: number }) {
    return sdk.requestData(sdk.GET('/v1/maintenance/summary', { params: { query: params } }));
  },

  async getPlans(params?: VehiclePlansParams) {
    return sdk.requestData(
      sdk.GET('/v1/maintenance/plans', {
        params: { query: params },
        querySerializer: { array: { style: 'form', explode: false } },
      })
    );
  },

  async completePlan(id: string, body: CompleteMaintenancePlan) {
    return sdk.requestData(
      sdk.POST('/v1/maintenance/plans/{id}/complete', { params: { path: { id } }, body })
    );
  },

  async getRecords(params?: MaintenanceRecordsParams) {
    return sdk.requestData(
      sdk.GET('/v1/maintenance/records', {
        params: { query: params },
      })
    );
  },

  async logRecord(body: LogMaintenanceRecord) {
    return sdk.requestData(sdk.POST('/v1/maintenance/records', { body }));
  },

  async updateRecord(id: string, body: UpdateMaintenanceRecord) {
    return sdk.requestData(
      sdk.PATCH('/v1/maintenance/records/{id}', { params: { path: { id } }, body })
    );
  },

  async deleteRecord(id: string) {
    return sdk.requestEmpty(
      sdk.DELETE('/v1/maintenance/records/{id}', { params: { path: { id } } })
    );
  },

  async getAccumulators(vehicleId: string) {
    return sdk.requestData(
      sdk.GET('/v1/vehicles/{id}/accumulators', { params: { path: { id: vehicleId } } })
    );
  },

  /**
   * Spend per vehicle over a window. Money stays per currency — the rows are
   * keyed by vehicle and currency, so callers must not sum across them.
   */
  async getCosts(params: MaintenanceCostsParams) {
    return sdk.requestData(
      sdk.GET('/v1/maintenance/costs', {
        params: {
          query: {
            from: params.from,
            to: params.to,
            ...(params.vehicleId ? { vehicleId: params.vehicleId } : {}),
          },
        },
      })
    );
  },

  /**
   * One photo or receipt onto a record. FormData carries the file as
   * `{ uri, name, type }` — JSON cannot hold bytes, and setting a Content-Type
   * by hand would drop the multipart boundary `fetch` writes itself.
   */
  async uploadAttachment(recordId: string, file: MaintenanceUpload) {
    const form = new FormData();
    form.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.mimeType,
    } as unknown as Blob);

    // The published upload operation has no requestBody schema. Supply the
    // native FormData through SDK middleware while keeping the response typed.
    const result = await sdk.POST('/v1/maintenance/records/{id}/attachments', {
      params: { path: { id: recordId } },
      middleware: [{ onRequest: ({ request }) => new Request(request, { body: form }) }],
    });
    if (!result.response.ok) {
      throw new Error(`Attachment upload failed with status ${result.response.status}`);
    }
    return sdk.requestData(Promise.resolve(result));
  },

  async deleteAttachment(recordId: string, attachmentId: string) {
    return sdk.requestEmpty(
      sdk.DELETE('/v1/maintenance/records/{id}/attachments/{attachmentId}', {
        params: { path: { id: recordId, attachmentId } },
      })
    );
  },

  /** Download into the cache and open the native share sheet. */
  async downloadAttachment(recordId: string, attachment: MaintenanceAttachment) {
    // A dropped connection rejects `fetch` or `arrayBuffer` rather than
    // answering with a status, so every step sits inside the one try and the
    // caller always gets a result to clear its spinner on.
    try {
      const result = await sdk.GET('/v1/maintenance/records/{id}/attachments/{attachmentId}', {
        params: { path: { id: recordId, attachmentId: attachment.id } },
        parseAs: 'arrayBuffer',
      });
      if (!result.response.ok) {
        return { ok: false, reason: `Download failed with status ${result.response.status}` };
      }
      const bytes = new Uint8Array(await sdk.requestData(Promise.resolve(result)));
      const file = new File(Paths.cache, attachment.fileName);
      if (file.exists) file.delete();
      file.create();
      file.write(bytes);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: attachment.mimeType,
          dialogTitle: attachment.fileName,
        });
      }
      return { ok: true, uri: file.uri };
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : 'Download failed' };
    }
  },
};
