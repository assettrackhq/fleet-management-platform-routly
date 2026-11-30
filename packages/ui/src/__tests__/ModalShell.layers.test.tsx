import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ModalShell } from '../ModalShell';

describe('ModalShell layers', () => {
  it('leaves Escape to a layer inside it that already handled the key', () => {
    const onClose = vi.fn();
    render(
      <ModalShell onClose={onClose}>
        <button type="button">Inside</button>
      </ModalShell>
    );
    // A Radix Select or Popover dismisses itself in the capture phase and
    // marks the event handled.
    const handled = (event: KeyboardEvent) => event.preventDefault();
    document.addEventListener('keydown', handled, { capture: true });
    fireEvent.keyDown(document, { key: 'Escape' });
    document.removeEventListener('keydown', handled, { capture: true });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes only the dialog on top', () => {
    const below = vi.fn();
    const above = vi.fn();
    render(
      <>
        <ModalShell onClose={below}>
          <button type="button">Below</button>
        </ModalShell>
        <ModalShell onClose={above}>
          <button type="button">Above</button>
        </ModalShell>
      </>
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(above).toHaveBeenCalledTimes(1);
    expect(below).not.toHaveBeenCalled();
  });

  it('renders into the body, not into the element that opened it', () => {
    const { container } = render(
      <td>
        <ModalShell onClose={vi.fn()}>
          <button type="button">Inside</button>
        </ModalShell>
      </td>,
      { container: document.body.appendChild(document.createElement('tr')) }
    );
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(screen.getByRole('dialog').parentElement?.parentElement).toBe(document.body);
  });

  it('locks page scroll while open and restores it after', () => {
    const { unmount } = render(
      <ModalShell onClose={vi.fn()}>
        <button type="button">Inside</button>
      </ModalShell>
    );
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('');
  });
});

it('releases page scroll only when the last of two dialogs closes', () => {
  const first = render(
    <ModalShell onClose={vi.fn()}>
      <button type="button">First</button>
    </ModalShell>
  );
  const second = render(
    <ModalShell onClose={vi.fn()}>
      <button type="button">Second</button>
    </ModalShell>
  );
  first.unmount();
  expect(document.body.style.overflow).toBe('hidden');
  second.unmount();
  expect(document.body.style.overflow).toBe('');
});

describe('ModalShell on a phone', () => {
  it('rises as a bottom sheet with its own scroll and the safe area', () => {
    render(
      <ModalShell onClose={() => undefined}>
        <button type="button">Only</button>
      </ModalShell>
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('max-md:rounded-t-2xl');
    expect(dialog.className).toContain('max-md:overflow-y-auto');
    expect(dialog.className).toContain('max-md:pb-[var(--safe-bottom)]');
    expect(dialog.parentElement?.className).toContain('items-end');
  });

  it('fills the screen with fullScreen', () => {
    render(
      <ModalShell onClose={() => undefined} fullScreen>
        <button type="button">Only</button>
      </ModalShell>
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('max-md:h-dvh');
    expect(dialog.className).toContain('max-md:pt-[var(--safe-top)]');
    expect(dialog.parentElement?.className).toContain('items-stretch');
  });
});
