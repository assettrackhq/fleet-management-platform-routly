import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SnapSheet } from '..';

describe('SnapSheet', () => {
  it('starts at peek, cycles by handle tap, and only scrolls content at full', () => {
    render(
      <div>
        <SnapSheet label="Vehicles">
          <p>Vehicle list</p>
        </SnapSheet>
      </div>
    );
    const handle = screen.getByRole('button', { name: 'Resize sheet: Vehicles' });
    const content = document.getElementById(handle.getAttribute('aria-controls') ?? '');
    expect(handle).toHaveAttribute('aria-expanded', 'false');
    expect(handle).toHaveAttribute('aria-description', 'Collapsed');
    expect(content).toHaveStyle({ overflowY: 'hidden', touchAction: 'none' });

    fireEvent.click(handle);
    expect(handle).toHaveAttribute('aria-description', 'Half height');
    expect(content).toHaveStyle({ overflowY: 'hidden' });
    fireEvent.click(handle);
    expect(handle).toHaveAttribute('aria-description', 'Expanded');
    expect(content).toHaveStyle({ overflowY: 'auto', touchAction: 'pan-y' });
    fireEvent.click(handle);
    expect(handle).toHaveAttribute('aria-expanded', 'false');
    expect(content).toHaveStyle({ overflowY: 'hidden' });
  });

  it('moves between bounded snap points using the arrow keys', () => {
    render(
      <div>
        <SnapSheet label="Events">
          <p>Event list</p>
        </SnapSheet>
      </div>
    );
    const handle = screen.getByRole('button', { name: 'Resize sheet: Events' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    expect(handle).toHaveAttribute('aria-description', 'Collapsed');
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    expect(handle).toHaveAttribute('aria-description', 'Half height');
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    expect(handle).toHaveAttribute('aria-description', 'Expanded');
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    expect(handle).toHaveAttribute('aria-description', 'Half height');
  });

  it('locks its scrolling ancestors and restores their overflow when removed', () => {
    const { unmount } = render(
      <div data-testid="page" style={{ overflowY: 'auto' }}>
        <SnapSheet label="Vehicles">List</SnapSheet>
      </div>
    );
    const page = screen.getByTestId('page');
    expect(page.style.overflowY).toBe('hidden');
    unmount();
    expect(page.style.overflowY).toBe('auto');
  });
});
