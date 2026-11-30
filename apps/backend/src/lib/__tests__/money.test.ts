import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { reimbursementFor, sumMoney, toMoneyNumber } from '../money.js';

/**
 * Expenses were stored as `double precision` and added up with `+`.
 *
 * Binary floating point cannot hold a tenth, so a handful of ordinary receipts
 * produced a total that was visibly wrong by a fraction of a cent — and a
 * reimbursement is a number somebody is paid.
 */

const decimal = (value: string) => new Prisma.Decimal(value);

describe('money', () => {
  it('adds amounts exactly', () => {
    // 0.1 + 0.2 + 0.3 is 0.6000000000000001 in binary floating point.
    expect(sumMoney([decimal('0.10'), decimal('0.20'), decimal('0.30')])).toBe(0.6);
    expect(sumMoney([decimal('19.99'), decimal('0.01')])).toBe(20);
  });

  it('adds nothing to nothing', () => {
    expect(sumMoney([])).toBe(0);
    expect(sumMoney([null, undefined])).toBe(0);
  });

  it('leaves the API a number, not a Decimal', () => {
    // A Decimal serialises to a JSON string, and the clients call `.toFixed()`.
    expect(toMoneyNumber(decimal('12.50'))).toBe(12.5);
    expect(typeof toMoneyNumber(decimal('12.50'))).toBe('number');
  });

  it('rounds to the cent', () => {
    expect(toMoneyNumber(decimal('12.345'))).toBe(12.35);
    expect(toMoneyNumber(decimal('12.344'))).toBe(12.34);
  });

  it('multiplies a distance by a rate without drift', () => {
    expect(reimbursementFor(100, decimal('0.30'))).toBe(30);
    expect(reimbursementFor(37.4, decimal('0.655'))).toBe(24.5);
  });

  it('says nothing rather than zero when no rate is set', () => {
    // "Not reimbursable" and "reimbursed nothing" are different answers.
    expect(reimbursementFor(100, null)).toBeNull();
    expect(reimbursementFor(100, undefined)).toBeNull();
    expect(reimbursementFor(100, decimal('0'))).toBe(0);
  });
});
