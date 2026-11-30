/**
 * The guards around the one button in the console that deletes customer
 * history.
 *
 * Pruning stays a deliberate two-step — an enabled button, then a confirm
 * dialog naming the row count — and never an accident of state: off on the
 * server, nothing expired, or a run already in flight all keep the button
 * shut.
 */
export function canPrune(
  pruningEnabled: boolean,
  expiredTotal: number,
  isPending: boolean
): boolean {
  return pruningEnabled && expiredTotal > 0 && !isPending;
}

export function formatPruneConfirm(expiredTotal: number): string {
  return `${expiredTotal.toLocaleString()} rows past their window will be permanently deleted.`;
}

export function formatPruneResult(deleted: number): string {
  return `Deleted ${deleted} rows`;
}
