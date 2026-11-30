import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { AssignmentHistory } from '../AssignmentHistory';

const query = vi.hoisted(() => ({
  data: undefined as unknown[] | undefined,
  isLoading: false,
  isError: false,
  isPlaceholderData: false,
  refetch: vi.fn(),
}));

vi.mock('@/hooks', () => ({ useDriverAssignments: () => query }));

describe('AssignmentHistory', () => {
  it('shows a failed request as a failure with a retry, not as "no assignments"', () => {
    query.isError = true;
    query.data = undefined;
    render(<AssignmentHistory driverId="d1" />);

    expect(screen.getByRole('alert')).toHaveTextContent(i18n.t('common.error'));
    expect(screen.queryByText(i18n.t('drivers.noAssignments'))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: i18n.t('common.retry') }));
    expect(query.refetch).toHaveBeenCalledTimes(1);
  });

  it('still says there are no assignments when the answer is an empty list', () => {
    query.isError = false;
    query.data = [];
    render(<AssignmentHistory driverId="d1" />);

    expect(screen.getByText(i18n.t('drivers.noAssignments'))).toBeInTheDocument();
  });
});
