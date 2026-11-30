import type { Pagination } from './organizations';

// NOTE: kept hand-written — the SDK inlines pagination into each response, so
// there is no generic to derive this from.
export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}
