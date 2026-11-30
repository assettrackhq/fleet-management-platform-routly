import { COLLECTION_PAGE_SIZE } from '@/api/paging';
import { sdk } from './client';

/** Vehicle groups. On a phone they are a filter, not a thing to manage. */
export const groupsApi = {
  async getAll() {
    return sdk.requestData(
      sdk.GET('/v1/groups', { params: { query: { limit: COLLECTION_PAGE_SIZE } } })
    );
  },
};
