import { pageRange } from '@routly/ui';

/** "Showing 26 to 50 of 109 users", under every paginated table in the console. */
export function pageSummary(
  pagination: { page: number; limit: number; total: number },
  itemName: string
): string {
  const { first, last } = pageRange(pagination.page, pagination.limit, pagination.total);
  return `Showing ${first} to ${last} of ${pagination.total} ${itemName}`;
}
