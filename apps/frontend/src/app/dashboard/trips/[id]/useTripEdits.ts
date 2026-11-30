import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useCreateExpense, useDeleteExpense, useUpdateTrip } from '@/hooks';
import type { CreateExpenseInput, UpdateTripInput } from '@/lib/api';

/** What the trip page writes: its metadata and its expenses, each with a toast. */
export function useTripEdits(tripId: string) {
  const { t } = useTranslation();
  const updateTrip = useUpdateTrip();
  const createExpense = useCreateExpense();
  const deleteExpense = useDeleteExpense();

  const saveMetadata = async (data: UpdateTripInput) => {
    try {
      await updateTrip.mutateAsync({ id: tripId, data });
      toast.success(t('trips.updated'));
    } catch {
      toast.error(t('trips.updateFailed'));
    }
  };

  const addExpense = async (data: CreateExpenseInput) => {
    try {
      await createExpense.mutateAsync({ tripId, data });
      toast.success(t('trips.expenseAdded'));
    } catch {
      toast.error(t('trips.expenseAddFailed'));
    }
  };

  const removeExpense = async (expenseId: string) => {
    try {
      await deleteExpense.mutateAsync({ tripId, expenseId });
      toast.success(t('trips.expenseDeleted'));
    } catch {
      toast.error(t('trips.expenseDeleteFailed'));
    }
  };

  return {
    saveMetadata,
    isSaving: updateTrip.isPending,
    addExpense,
    removeExpense,
    isChangingExpenses: createExpense.isPending || deleteExpense.isPending,
  };
}
