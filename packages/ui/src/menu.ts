/**
 * The row-action menu every table opens from its "…" button.
 *
 * Five tables carried their own copy of these strings, and none of them lit an
 * item that had keyboard focus: `outline-hidden` took the outline away and only
 * `hover:` put a background back, so arrowing through a menu showed nothing.
 * Radix marks the focused item with `data-highlighted`, for mouse and keyboard
 * alike, and that is what these key on.
 */
export const MENU_CONTENT =
  'z-50 min-w-[140px] rounded-lg border border-border bg-popover p-1 shadow-medium';

const MENU_ITEM_BASE =
  'flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-hidden';

export const MENU_ITEM = `${MENU_ITEM_BASE} text-foreground data-highlighted:bg-muted`;

export const MENU_ITEM_DESTRUCTIVE = `${MENU_ITEM_BASE} text-error data-highlighted:bg-error/12`;

export const MENU_SEPARATOR = 'my-1 h-px bg-border';
