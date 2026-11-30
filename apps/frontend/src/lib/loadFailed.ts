interface QueryOutcome {
  isError: boolean;
  data: unknown;
  isPlaceholderData: boolean;
}

/**
 * The request failed and there is nothing of its own to show.
 *
 * A screen that reads only `data` draws a failure as an empty list — "nothing
 * here yet, create one" over a server that never answered. Rows kept from an
 * earlier answer to the same question stay on screen when a refetch fails;
 * rows held over from a different page or filter (`placeholderData`) are not
 * an answer to this one and do not count.
 */
export function loadFailed(query: QueryOutcome): boolean {
  return query.isError && (query.data === undefined || query.isPlaceholderData);
}
