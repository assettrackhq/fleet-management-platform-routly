import { ModalShell } from '@routly/ui';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

/**
 * The frame ten modals were each drawing for themselves. None of them closed on
 * Escape and none announced itself as a dialog; both now happen in one place.
 */

// The scrim is the dialog's sibling. Both render into `document.body`, not into
// the test's container, as Radix dialogs did.
const scrim = () => screen.getByRole('dialog').previousElementSibling as Element;

describe('ModalShell', () => {
  it('is a dialog named by its heading', () => {
    render(
      <ModalShell onClose={vi.fn()} labelledBy="title">
        <h2 id="title">Edit vehicle</h2>
      </ModalShell>
    );
    expect(screen.getByRole('dialog', { name: 'Edit vehicle' })).toBeInTheDocument();
  });

  it('closes on Escape and on the scrim', () => {
    const onClose = vi.fn();
    render(
      <ModalShell onClose={onClose}>
        <p>Body</p>
      </ModalShell>
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(scrim());
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('refuses both while a submit is in flight', () => {
    // Closing mid-save would leave the user unsure whether it went through.
    const onClose = vi.fn();
    render(
      <ModalShell onClose={onClose} isBusy>
        <p>Body</p>
      </ModalShell>
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(scrim());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps a form with unsaved input open on Escape and on the scrim', () => {
    // A stray click outside a half-filled form used to discard everything typed.
    const onClose = vi.fn();
    render(
      <ModalShell onClose={onClose} dirty>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </ModalShell>
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(scrim());
    expect(onClose).not.toHaveBeenCalled();

    // The person asked for this one, so it closes at once.
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on both again once the input is saved or cleared', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <ModalShell onClose={onClose} dirty>
        <p>Body</p>
      </ModalShell>
    );
    rerender(
      <ModalShell onClose={onClose} dirty={false}>
        <p>Body</p>
      </ModalShell>
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(scrim());
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('stops listening once it is gone', () => {
    // The listener is on `document`, so a modal that unmounts without removing
    // it would keep closing itself for the rest of the session.
    const onClose = vi.fn();
    const { unmount } = render(
      <ModalShell onClose={onClose}>
        <p>Body</p>
      </ModalShell>
    );
    unmount();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
});
