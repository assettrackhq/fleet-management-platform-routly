import { fixtureUuid } from '../../fixtureUuid';
import type { DemoRecord } from './types';

export interface ItemBody {
  kind: 'PART' | 'LABOUR';
  description: string;
  partNumber?: string | null;
  quantity: number;
  unitPrice: number;
}

/** The stored rows for a write's positions, numbered like the backend's. */
export function itemRows(items: ItemBody[]): DemoRecord['items'] {
  const stamp = Date.now();
  return items.map((item, i) => ({
    id: fixtureUuid(`mri_${stamp}_${i}`),
    kind: item.kind,
    description: item.description,
    partNumber: item.partNumber ?? null,
    quantity: String(item.quantity),
    unitPrice: String(item.unitPrice),
    lineTotal: (item.quantity * item.unitPrice).toFixed(2),
  }));
}

/**
 * The backend's `costFor`, minus its 400s: the positions' sum when there are
 * any, otherwise the hand total — and `undefined` to leave the stored cost
 * alone. A `cost: null` sent beside new positions is the form saying "the
 * rows own it", not "blank the bill".
 */
export function costOf(
  items: DemoRecord['items'] | undefined,
  cost: number | string | null | undefined
): string | null | undefined {
  if (items && items.length > 0) {
    const cents = items.reduce((sum, item) => sum + Math.round(Number(item.lineTotal) * 100), 0);
    return (cents / 100).toFixed(2);
  }
  if (cost === undefined) return undefined;
  return cost === null ? null : Number(cost).toFixed(2);
}
