import type { GenerateReportParams } from '@/types';
import { sdk } from './client';

/**
 * Reports.
 *
 * Listing templates and running them, with no builder. There
 * is no export call here either: the server's export endpoints answer with a
 * file, and a phone has nowhere to put one that a browser's download folder
 * stands in for. The rows come back as data and the sharing screen turns them
 * into a file locally, which also means it works with no network behind it.
 */

export const reportsApi = {
  async getTemplates() {
    return sdk.requestData(sdk.GET('/v1/reports/templates'));
  },

  async generate(params: GenerateReportParams) {
    return sdk.requestData(sdk.POST('/v1/reports/generate', { body: params }));
  },
};
