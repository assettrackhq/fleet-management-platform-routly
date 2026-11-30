import * as React from 'react';
import { cn } from './cn';

export interface SidePanelProps extends React.ComponentProps<'aside'> {
  /** Labelled by the record heading inside. */
  labelledBy: string;
  /** Escape closes. The table behind stays usable, so this is the keyboard
    way out for a panel with no backdrop to click. */
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * The record panel: an aside beside the table on a wide screen, a full-screen
 * sheet on a phone.
 *
 * Deliberately not a dialog. The table stays visible, narrower, and usable —
 * arrows keep moving the selection under the panel — so there is no scrim to
 * click through, no focus trap and no scroll lock. `aria-modal` stays false
 * for the same reason: a modal would tell assistive tech the table is gone,
 * and it is not.
 *
 * Focus returns to whatever opened the panel when it closes, which is usually
 * the row the reader picked. Opening does not steal focus: the reader's hands
 * are on the table, and yanking them into the panel on every arrow press
 * would make the keyboard travel unusable.
 */
export function SidePanel({ labelledBy, onClose, className, children, ...props }: SidePanelProps) {
  const opener = React.useRef<Element | null>(null);
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  React.useEffect(() => {
    opener.current = document.activeElement;
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // A popover, menu or select open over the panel owns the key first: they
      // dismiss on Escape and mark it handled (Radix does this in the capture
      // phase, before this listener runs). Taking it again would close the
      // column chooser and the record under it with one press.
      if (event.defaultPrevented) return;
      event.preventDefault();
      onCloseRef.current();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  React.useEffect(
    () => () => {
      // Back to the row (or the button) that opened the panel — but only if
      // it is still on screen. A row unmounted by a refetch keeps nothing.
      const target = opener.current;
      if (target instanceof HTMLElement && document.contains(target)) target.focus();
    },
    []
  );

  return (
    <aside
      aria-labelledby={labelledBy}
      className={cn(
        // Full-screen page on a phone, a fixed aside beside the table above lg.
        // Below lg it keeps clear of the notch and the home indicator.
        'fixed inset-0 z-40 flex flex-col overscroll-contain bg-card pt-[var(--safe-top)] pb-[var(--safe-bottom)] lg:static lg:z-auto lg:w-[400px] lg:shrink-0 lg:rounded-xl lg:border lg:p-0 lg:shadow-sm',
        className
      )}
      {...props}
    >
      <SwipeHandle onSwipeDown={onClose} />
      {children}
    </aside>
  );
}

/** Pulling the grip down by this much closes the page. */
const SWIPE_CLOSE_PX = 64;

/**
 * The grip at the top of the full-screen page: a thumb-sized strip to drag
 * down, as on a sheet. There is no scrim to tap on a phone and the close
 * button is at the far corner, so this is the easy way out one-handed.
 */
function SwipeHandle({ onSwipeDown }: { onSwipeDown: () => void }) {
  const startY = React.useRef<number | null>(null);
  return (
    <div
      aria-hidden="true"
      className="flex h-6 shrink-0 touch-none items-center justify-center lg:hidden"
      onTouchStart={(event) => {
        startY.current = event.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(event) => {
        const end = event.changedTouches[0]?.clientY;
        if (startY.current !== null && end !== undefined && end - startY.current > SWIPE_CLOSE_PX) {
          onSwipeDown();
        }
        startY.current = null;
      }}
    >
      <span className="h-1 w-10 rounded-full bg-border" />
    </div>
  );
}
