import { Prisma } from '@prisma/client';

/**
 * Money, and the arithmetic it is allowed to take part in.
 *
 * Expense amounts and mileage rates are stored as `numeric`, not `double
 * precision`: a trip's total is the sum of its expenses, and a sum of binary
 * floats drifts — three receipts of 0.10 add up to 0.30000000000000004, and a
 * reimbursement is a number somebody is paid.
 *
 * Prisma hands `numeric` back as a `Decimal`, which serialises to a JSON string.
 * Every value leaving the API through here becomes a number again, because that
 * is what the clients have always been given and what they do arithmetic on.
 */

type Money = Prisma.Decimal | number | null | undefined;

const toDecimal = (value: Money): Prisma.Decimal =>
  value === null || value === undefined ? new Prisma.Decimal(0) : new Prisma.Decimal(value);

/** Two decimal places, as a number, for the JSON that goes out. */
export function toMoneyNumber(value: Money): number {
  return toDecimal(value).toDecimalPlaces(2).toNumber();
}

export function sumMoney(values: Money[]): number {
  const total = values.reduce<Prisma.Decimal>(
    (sum, value) => sum.plus(toDecimal(value)),
    new Prisma.Decimal(0)
  );
  return total.toDecimalPlaces(2).toNumber();
}

/**
 * What a distance is worth at a given rate.
 *
 * Returns null when no rate is set — that is "not reimbursable", which is not
 * the same as zero.
 */
export function reimbursementFor(distanceKm: number, rate: Money): number | null {
  if (rate === null || rate === undefined) return null;
  return new Prisma.Decimal(distanceKm).times(toDecimal(rate)).toDecimalPlaces(2).toNumber();
}
