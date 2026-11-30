import { toMoneyNumber } from '../../lib/money.js';

/**
 * `mileageRate` is a Prisma Decimal, which JSON writes as a string. The detail
 * route sends it as a number and the contract says number, so these do too.
 * `driverOverridden` is bookkeeping for recalculation, not part of the trip
 * the API describes, so it stays out of the response.
 */
export function withMoney<
  T extends {
    mileageRate: Parameters<typeof toMoneyNumber>[0] | null;
    driverOverridden: boolean;
  },
>({ driverOverridden: _bookkeeping, ...trip }: T) {
  return {
    ...trip,
    mileageRate: trip.mileageRate === null ? null : toMoneyNumber(trip.mileageRate),
  };
}
