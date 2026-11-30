import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmModal, type ConfirmModalProps } from '../ConfirmModal';

function renderModal(props: Partial<ConfirmModalProps> = {}) {
  const onConfirm = vi.fn();
  const onClose = vi.fn();
  render(
    <ConfirmModal
      isOpen
      onClose={onClose}
      onConfirm={onConfirm}
      title="Delete vehicle"
      description="This cannot be undone."
      confirmLabel="Delete"
      cancelLabel="Cancel"
      closeLabel="Close"
      {...props}
    />
  );
  return { onConfirm, onClose };
}

describe('ConfirmModal', () => {
  it('renders nothing while closed', () => {
    renderModal({ isOpen: false });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders its labels and calls onConfirm', () => {
    const { onConfirm, onClose } = renderModal();
    expect(screen.getByText('Delete vehicle')).toBeInTheDocument();
    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disables every button while pending', () => {
    renderModal({ isPending: true });
    for (const name of ['Delete', 'Cancel', 'Close']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
  });

  it('disables confirm on request without holding cancel', () => {
    renderModal({ confirmDisabled: true });
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });
});
