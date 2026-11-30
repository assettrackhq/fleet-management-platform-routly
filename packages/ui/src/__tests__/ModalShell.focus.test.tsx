import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ModalShell } from '../ModalShell';

function Harness() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open
      </button>
      {isOpen && (
        <ModalShell onClose={() => setIsOpen(false)}>
          <button type="button">First</button>
          <button type="button">Last</button>
        </ModalShell>
      )}
    </>
  );
}

function open() {
  render(<Harness />);
  const opener = screen.getByRole('button', { name: 'Open' });
  opener.focus();
  fireEvent.click(opener);
  return opener;
}

describe('ModalShell focus', () => {
  it('moves focus into the dialog when it opens', () => {
    open();
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();
  });

  it('wraps Tab from the last control to the first, and back with Shift', () => {
    open();
    const first = screen.getByRole('button', { name: 'First' });
    const last = screen.getByRole('button', { name: 'Last' });

    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(first).toHaveFocus();

    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });

  it('returns focus to the opener when it closes', () => {
    const opener = open();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('leaves focus on a field that took it with autoFocus', () => {
    render(
      <ModalShell onClose={vi.fn()}>
        <button type="button">Cancel</button>
        {/* biome-ignore lint/a11y/noAutofocus: the case under test */}
        <input aria-label="Name" autoFocus />
      </ModalShell>
    );
    expect(screen.getByLabelText('Name')).toHaveFocus();
  });
});

describe('ModalShell focus, beyond the card', () => {
  it('lands on the first field, not on the close button drawn before it', () => {
    render(
      <ModalShell onClose={vi.fn()}>
        <button type="button" aria-label="Close" data-modal-close>
          x
        </button>
        <input aria-label="Name" />
      </ModalShell>
    );
    expect(screen.getByLabelText('Name')).toHaveFocus();
  });

  it('skips the close button when there is no field', () => {
    render(
      <ModalShell onClose={vi.fn()}>
        <button type="button" aria-label="Close" data-modal-close>
          x
        </button>
        <button type="button">Cancel</button>
      </ModalShell>
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('pulls focus back when something behind the scrim takes it', () => {
    render(
      <>
        <button type="button">Behind</button>
        <ModalShell onClose={vi.fn()}>
          <button type="button">Inside</button>
        </ModalShell>
      </>
    );
    // What a Radix menu does a tick after the item that opened the dialog:
    // it restores focus to its trigger.
    screen.getByRole('button', { name: 'Behind', hidden: true }).focus();
    expect(screen.getByRole('button', { name: 'Inside' })).toHaveFocus();
  });

  it('lets focus go behind it while trapFocus is off', () => {
    render(
      <>
        <button type="button">Editor</button>
        <ModalShell onClose={vi.fn()} trapFocus={false}>
          <button type="button">Inside</button>
        </ModalShell>
      </>
    );
    const editor = screen.getByRole('button', { name: 'Editor', hidden: true });
    editor.focus();
    expect(editor).toHaveFocus();
  });

  it('returns focus to the opener even when a field took it with autoFocus', () => {
    function AutoFocusHarness() {
      const [isOpen, setIsOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setIsOpen(true)}>
            Open
          </button>
          {isOpen && (
            <ModalShell onClose={() => setIsOpen(false)}>
              {/* biome-ignore lint/a11y/noAutofocus: the case under test */}
              <input aria-label="Name" autoFocus />
            </ModalShell>
          )}
        </>
      );
    }
    render(<AutoFocusHarness />);
    const opener = screen.getByRole('button', { name: 'Open' });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByLabelText('Name')).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(opener).toHaveFocus();
  });
});
