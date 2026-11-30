import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TripExpense } from '@/lib/api';
import { createWrapper } from '@/test/utils';
import { ExpenseSection } from './ExpenseSection';

const expense = {
  id: 'exp-1',
  type: 'TOLL',
  amount: 12.5,
  currency: 'USD',
  description: 'Bridge',
} as TripExpense;

function setup() {
  const onDelete = vi.fn().mockResolvedValue(undefined);
  render(
    <ExpenseSection
      expenses={[expense]}
      totalExpenses={12.5}
      onAdd={vi.fn()}
      onDelete={onDelete}
      isLoading={false}
    />,
    { wrapper: createWrapper() }
  );
  fireEvent.click(screen.getByRole('button', { name: 'Delete expense' }));
  return onDelete;
}

describe('deleting a trip expense', () => {
  it('asks before deleting and deletes on confirm', async () => {
    const onDelete = setup();
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith('exp-1');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull());
  });

  it('deletes nothing when the dialog is cancelled', () => {
    const onDelete = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });
});
