/**
 * Maintenance money in minor units.
 *
 * Costs are stored as Decimal(12, 2), but a column of them added up as floats
 * prints `0.30000000000000004`. Every sum is integer cents, and a value
 * becomes a decimal again only at the edge, where it is sent or written.
 */

export interface PricedItem {
  kind: string;
  quantity: unknown;
  unitPrice: unknown;
}

/** A stored Decimal, a number or a numeric string, in cents; 0 when unknown. */
export function toCents(value: unknown): number {
  if (value === null || value === undefined) return 0;
  const amount = Number(String(value));
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

export function fromCents(cents: number): number {
  return cents / 100;
}

/**
 * One position's line total, rounded to the cent the way the record total
 * was when the positions were written, so the split adds up to the stored cost.
 */
export function lineCents(quantity: unknown, unitPrice: unknown): number {
  const quantityCents = toCents(quantity);
  const priceCents = toCents(unitPrice);
  return Math.round((quantityCents * priceCents) / 100);
}

/** A record's positions split into parts and labour, in cents. */
export function splitCents(items: PricedItem[]): { parts: number; labour: number } {
  let parts = 0;
  let labour = 0;
  for (const item of items) {
    const line = lineCents(item.quantity, item.unitPrice);
    if (item.kind === 'LABOUR') labour += line;
    else parts += line;
  }
  return { parts, labour };
}

/** Cost per 1000 km, to the cent; null without kilometres to divide by. */
export function per1000km(cents: number, distanceKm: number): number | null {
  return distanceKm > 0 ? Math.round((1000 * cents) / distanceKm) / 100 : null;
}
