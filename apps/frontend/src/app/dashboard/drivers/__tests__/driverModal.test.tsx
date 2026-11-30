import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test/utils';
import { DriverModal } from '../components/DriverModal';

/**
 * A form that holds typed input is not thrown away by a stray click outside it
 * or by Escape; the buttons the person presses on purpose still close it.
 */
const scrim = () => screen.getByRole('dialog').previousElementSibling as Element;

function open(onClose: () => void) {
  render(<DriverModal isOpen isLoading={false} onClose={onClose} onSubmit={async () => {}} />, {
    wrapper: createWrapper(),
  });
}

describe('driver modal', () => {
  it('closes on Escape and the scrim while nothing has been typed', () => {
    const onClose = vi.fn();
    open(onClose);

    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(scrim());
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('stays open on Escape and the scrim once a field holds input', async () => {
    const onClose = vi.fn();
    open(onClose);

    const name = screen.getByRole('dialog').querySelector('input[name="name"]') as Element;
    fireEvent.change(name, { target: { value: 'Ann' } });
    await screen.findByDisplayValue('Ann');
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(scrim());
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
