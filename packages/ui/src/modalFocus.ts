/**
 * Focus and stacking rules for `ModalShell`, kept apart from its markup.
 *
 * Every open shell registers itself here, so the rules can ask "is this the
 * dialog on top?" — Escape and the focus trap belong to that one only.
 */

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]',
]
  .map((selector) => `${selector}:not([tabindex="-1"])`)
  .join(', ');

const FIELD = 'input, select, textarea, [role="combobox"]';

/**
 * Where focus may sit outside the card without being pulled back: a Radix
 * Select or Popover renders its content in a portal of its own, and the
 * toaster is announced, not trapped.
 */
const OUTSIDE_ALLOWED = '[data-radix-popper-content-wrapper], [data-sonner-toaster]';

/** The close button in a dialog's header. Initial focus skips it. */
const CLOSE_ATTRIBUTE = 'data-modal-close';

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => !element.closest('[hidden], [aria-hidden="true"], [inert]')
  );
}

/**
 * The first field if there is one — what the dialog is for — else the first
 * control that is not the header's close button. The deleted Radix content
 * put Close last; drawing it first must not make it the landing spot.
 */
export function initialFocus(card: HTMLElement): HTMLElement {
  const items = focusables(card);
  return (
    items.find((element) => element.matches(FIELD)) ??
    items.find((element) => !element.hasAttribute(CLOSE_ATTRIBUTE)) ??
    items[0] ??
    card
  );
}

const stack: HTMLElement[] = [];
let overflowBefore = '';

/**
 * Registers an open dialog. Page scroll is locked by the first and released by
 * the last: two dialogs each saving and restoring `overflow` would leave it
 * locked when they close in the order they opened.
 */
export function pushModal(card: HTMLElement) {
  if (stack.length === 0) {
    overflowBefore = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  stack.push(card);
}

export function popModal(card: HTMLElement) {
  const index = stack.lastIndexOf(card);
  if (index !== -1) stack.splice(index, 1);
  if (stack.length === 0) document.body.style.overflow = overflowBefore;
}

export function isTopModal(card: HTMLElement) {
  return stack[stack.length - 1] === card;
}

export function mayHoldFocusOutside(target: EventTarget | null) {
  return target instanceof Element && target.closest(OUTSIDE_ALLOWED) !== null;
}

/** Tab and Shift+Tab wrap inside the card, and pull focus back if it fell out. */
export function trapTab(event: KeyboardEvent, card: HTMLElement) {
  const items = focusables(card);
  if (items.length === 0) {
    event.preventDefault();
    card.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!card.contains(active) && !mayHoldFocusOutside(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}
