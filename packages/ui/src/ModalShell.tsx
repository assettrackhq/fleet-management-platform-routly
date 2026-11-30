import * as React from 'react';
import { createPortal } from 'react-dom';
import { Card } from './Card';
import { cn } from './cn';
import {
  initialFocus,
  isTopModal,
  mayHoldFocusOutside,
  popModal,
  pushModal,
  trapTab,
} from './modalFocus';

/**
 * The frame every modal in the product was drawing for itself.
 *
 * Ten components carried the same three lines — a fixed centred container, a
 * `bg-black/60 backdrop-blur-xs` scrim wired to `onClose`, and a
 * `relative w-full max-w-md shadow-xl mx-4` card. Ten copies meant ten chances
 * to differ, and they had already started to: some blurred, one did not, and
 * the widths had drifted.
 *
 * None of them closed on Escape, and none said they were a dialog. Both are
 * fixed here rather than ten times.
 *
 * The scrim is black on purpose, in both themes: it is a shadow cast over the
 * page, not a surface, so it does not take a theme token.
 *
 * On a phone (below `md`) it is a bottom sheet, or a full-screen page with
 * `fullScreen`: the one rule the shared components use for "phone" is the `md`
 * breakpoint for layout and `pointer: coarse` for target sizing (see base.css).
 *
 * Focus is held inside while it is open. The admin console's Radix dialogs
 * trapped it and this frame did not, so moving the console onto it would have
 * let Tab walk out behind the scrim. Focus goes to the first field on open
 * (unless one already took it with `autoFocus`), Tab wraps at both ends, focus
 * that something else moves behind the scrim — a Radix menu restoring its
 * trigger — is pulled back, and it returns to whatever opened the dialog when
 * it closes. The rules live in `modalFocus.ts`.
 *
 * It renders into `document.body`, as Radix did: opened from inside a table
 * cell it would otherwise inherit the cell's alignment and `nowrap`. Page
 * scroll is locked while it is open. Only the top dialog answers Escape, and
 * not when a Select or Popover inside it already handled the key.
 */

export interface ModalShellProps {
  onClose: () => void;
  children: React.ReactNode;
  /** Blocks the scrim and Escape while a submit is in flight. */
  isBusy?: boolean;
  /**
   * The form holds input that has not been saved: the scrim and Escape stop
   * closing it, so a stray click cannot discard what was typed. The dialog's
   * own Cancel and close buttons call `onClose` themselves and still work.
   */
  dirty?: boolean;
  /** Id of the heading that names this dialog. */
  labelledBy?: string;
  /** Width of the card. Defaults to the `max-w-md` the product settled on. */
  className?: string;
  /** Set false for a panel that has no scrim of its own to blur. */
  blur?: boolean;
  /**
   * Set false while something the dialog opened sits over it (a full-screen
   * editor) and needs focus of its own; Tab and stray focus are left alone.
   */
  trapFocus?: boolean;
  /**
   * On a phone, fill the screen instead of rising as a sheet — for a long
   * form or an editor that wants every pixel. From `md` up it is the same card.
   */
  fullScreen?: boolean;
}

export function ModalShell({
  onClose,
  children,
  isBusy = false,
  dirty = false,
  labelledBy,
  className,
  blur = true,
  trapFocus = true,
  fullScreen = false,
}: ModalShellProps) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  // Read during the first render, before a child's `autoFocus` moves focus
  // into the dialog and the opener can no longer be told apart from it.
  const [opener] = React.useState(() =>
    typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)
  );
  const trapRef = React.useRef(trapFocus);
  trapRef.current = trapFocus;

  React.useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    pushModal(card);
    if (!card.contains(document.activeElement)) initialFocus(card).focus();

    const onFocusIn = (event: FocusEvent) => {
      if (!trapRef.current || !isTopModal(card)) return;
      if (card.contains(event.target as Node)) return;
      if (mayHoldFocusOutside(event.target)) return;
      initialFocus(card).focus();
    };
    // The on-screen keyboard covers the lower half of a sheet. Once it has had
    // time to open, bring the field being typed in back into view.
    let reveal: number | undefined;
    const onFieldFocus = (event: FocusEvent) => {
      const field = event.target;
      if (!(field instanceof HTMLElement) || !card.contains(field)) return;
      if (!field.matches('input, textarea, select, [contenteditable]')) return;
      window.clearTimeout(reveal);
      reveal = window.setTimeout(() => field.scrollIntoView({ block: 'center' }), 300);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab' && trapRef.current && isTopModal(card)) trapTab(event, card);
    };
    document.addEventListener('focusin', onFieldFocus);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      popModal(card);
      window.clearTimeout(reveal);
      document.removeEventListener('focusin', onFieldFocus);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('keydown', onKeyDown);
      if (opener?.isConnected) opener.focus();
    };
  }, [opener]);

  const isHeld = isBusy || dirty;
  React.useEffect(() => {
    if (isHeld) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const card = cardRef.current;
      if (card && isTopModal(card)) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isHeld, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-50 flex justify-center md:items-center',
        fullScreen ? 'items-stretch' : 'items-end'
      )}
    >
      <div
        className={cn('absolute inset-0 bg-overlay/45', blur && 'backdrop-blur-[1px]')}
        onClick={() => !isHeld && onClose()}
        aria-hidden="true"
      />
      <Card
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={cn(
          'relative w-full gap-0 shadow-lg outline-none md:mx-4 md:max-w-md md:rounded-xl',
          // A phone gets a sheet: flush to the sides and the bottom, scrolling
          // inside itself, clear of the notch and the home indicator. `dvh`
          // follows the browser chrome, so the top edge never hides behind it.
          fullScreen
            ? 'max-md:h-dvh max-md:max-w-none max-md:rounded-none max-md:border-0 max-md:pt-[var(--safe-top)]'
            : 'max-md:max-h-[calc(100dvh-var(--safe-top)-1rem)] max-md:max-w-none max-md:rounded-b-none max-md:rounded-t-2xl max-md:border-x-0 max-md:border-b-0',
          'max-md:overflow-y-auto max-md:pb-[var(--safe-bottom)]',
          className
        )}
      >
        {children}
      </Card>
    </div>,
    document.body
  );
}
