import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RelatedChip } from '../RelatedChip';
import { RecordHostContext } from '../recordHost';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

function renderInHost(ui: ReactNode, open: (type: string, id: string) => boolean) {
  return render(<RecordHostContext.Provider value={{ open }}>{ui}</RecordHostContext.Provider>);
}

describe('RelatedChip', () => {
  it('links to the full page when no screen holds a panel', () => {
    render(<RelatedChip type="vehicle" id="v1" label="Truck 021" />);

    const chip = screen.getByRole('link', { name: 'Truck 021' });
    expect(chip).toHaveAttribute('href', '/dashboard/vehicles/v1');
    // Not prevented: the link navigates as usual.
    expect(fireEvent.click(chip)).toBe(true);
  });

  it('opens in the panel host when it has a panel for the type', () => {
    const open = vi.fn(() => true);
    renderInHost(<RelatedChip type="driver" id="d1" label="Anna" />, open);

    expect(fireEvent.click(screen.getByRole('link', { name: 'Anna' }))).toBe(false);
    expect(open).toHaveBeenCalledWith('driver', 'd1');
  });

  it('falls through to the page when the host has no panel for it', () => {
    const open = vi.fn(() => false);
    renderInHost(<RelatedChip type="trip" id="t1" label="Trip" />, open);

    expect(fireEvent.click(screen.getByRole('link', { name: 'Trip' }))).toBe(true);
  });

  it('leaves a modified click to the browser', () => {
    const open = vi.fn(() => true);
    renderInHost(<RelatedChip type="driver" id="d1" label="Anna" />, open);

    expect(fireEvent.click(screen.getByRole('link', { name: 'Anna' }), { metaKey: true })).toBe(
      true
    );
    expect(open).not.toHaveBeenCalled();
  });
});
