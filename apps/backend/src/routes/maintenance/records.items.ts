import { fromCents, lineCents } from '@routly/shared';
import { badRequest } from '../../utils/httpErrors.js';

/**
 * A record's positions and the total they make.
 *
 * The total is the positions when there are any, otherwise the hand total.
 * Minor units throughout, so 0.1 + 0.2 never becomes 0.30000000000000004 in
 * somebody's ledger.
 */

export interface ItemInput {
  kind: 'PART' | 'LABOUR';
  description: string;
  partNumber?: string | null;
  quantity: number;
  unitPrice: number;
}

function itemsTotal(items: ItemInput[]): number | null {
  if (items.length === 0) return null;
  const cents = items.reduce((sum, item) => sum + lineCents(item.quantity, item.unitPrice), 0);
  return fromCents(cents);
}

/** The nested `create` rows, numbered in the order the garage listed them. */
export function itemRows(items: ItemInput[]) {
  return items.map((item, position) => ({
    kind: item.kind,
    description: item.description,
    partNumber: item.partNumber ?? null,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    position,
  }));
}

/**
 * The cost a write stores, or `undefined` to leave it alone.
 *
 * - Positions given: their sum. A `cost` sent alongside that disagrees is a
 *   400 — two totals for one invoice is a question, not something to pick.
 * - `items: []` makes the record unitemised and keeps the total it had (or
 *   the `cost` sent with it): clearing the positions is not clearing the bill.
 * - `cost` alone on a record that has positions is a 400. It would diverge
 *   from the lines it is meant to be the sum of; change the lines instead.
 */
export function costFor(
  write: { items?: ItemInput[]; cost?: number | null },
  hasItems: boolean
): string | null | undefined {
  const total = write.items ? itemsTotal(write.items) : null;
  if (total !== null) {
    if (write.cost != null && Math.round(write.cost * 100) !== Math.round(total * 100)) {
      badRequest(`cost ${write.cost} does not match the positions, which total ${total}`);
    }
    return total.toFixed(2);
  }
  if (write.cost === undefined) return undefined;
  if (hasItems && !write.items) {
    badRequest('This record is itemised: its cost is the sum of its positions');
  }
  return write.cost === null ? null : write.cost.toFixed(2);
}
