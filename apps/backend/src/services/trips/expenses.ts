import type { Prisma, PrismaClient } from '@prisma/client';

/** The API calls the trip an expense hangs on `tripId`; in storage it is the trip's activity. */
export const withTripId = <T extends { activityId: string }>(expense: T) => ({
  ...expense,
  tripId: expense.activityId,
});

export async function createTripExpense(
  prisma: PrismaClient,
  tripId: string,
  data: Omit<Prisma.TripExpenseUncheckedCreateInput, 'activityId' | 'organizationId'>
) {
  const { organizationId } = await prisma.activity.findFirstOrThrow({
    where: { id: tripId, type: 'trip' },
    select: { organizationId: true },
  });
  const expense = await prisma.tripExpense.create({
    data: {
      organizationId,
      activityId: tripId,
      type: data.type,
      amount: data.amount,
      currency: data.currency,
      description: data.description,
      receiptUrl: data.receiptUrl,
    },
  });
  return withTripId(expense);
}

export async function findTripExpense(prisma: PrismaClient, tripId: string, expenseId: string) {
  const expense = await prisma.tripExpense.findFirst({
    where: { id: expenseId, activityId: tripId },
  });
  return expense && withTripId(expense);
}

export async function updateTripExpense(
  prisma: PrismaClient,
  expenseId: string,
  data: Prisma.TripExpenseUpdateInput
) {
  return withTripId(await prisma.tripExpense.update({ where: { id: expenseId }, data }));
}

export function deleteTripExpense(prisma: PrismaClient, expenseId: string) {
  return prisma.tripExpense.delete({ where: { id: expenseId } });
}
