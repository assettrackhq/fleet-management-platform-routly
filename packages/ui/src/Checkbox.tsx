import { Check, Minus } from 'lucide-react';
import type * as React from 'react';
import { cn } from './cn';

/**
 * The one tick-box.
 *
 * There were five. A bare `<input>` in the browser's own blue; `accent-accent`,
 * which tints the native box but keeps the platform's shape; `text-accent
 * focus:ring-accent/50`, written for a forms plugin this app has never had and
 * so doing nothing; `rounded-md` on a native box, which a native box ignores;
 * and a drawn span in the multi-select whose `rounded-md` — 8px, half its
 * width — turned a 16px square into a circle, so the vehicle picker
 * looked like a list of radio buttons for a control that takes many.
 *
 * Still a native input, so the keyboard, the form, `register()` and the screen
 * reader work without help. `appearance-none` hands the drawing to the classes
 * below, and the tick is an icon laid over it that follows the input's state
 * through `peer-checked` and `peer-indeterminate`.
 *
 * `indeterminate` is a DOM property, not an attribute, so it goes through the ref.
 */

const BOX = 'size-4 shrink-0 rounded-sm border transition-colors';
const BOX_OFF = 'border-input bg-background';
const BOX_ON = 'border-accent bg-accent text-accent-foreground';
const GLYPH = 'pointer-events-none absolute inset-0 m-auto size-3 text-accent-foreground';
const STATE_ON =
  'checked:border-accent checked:bg-accent indeterminate:border-accent indeterminate:bg-accent';
const FOCUS =
  'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background';
/**
 * On a touch screen the input grows to an invisible 44px square centred on the
 * box, and a drawn box stands in for it: a 16px target in a table row is a
 * tap that lands on the row instead.
 */
const TOUCH_INPUT =
  'pointer-coarse:absolute pointer-coarse:top-1/2 pointer-coarse:left-1/2 pointer-coarse:size-11 pointer-coarse:-translate-1/2 pointer-coarse:opacity-0';
const TOUCH_BOX = cn(
  BOX,
  BOX_OFF,
  'pointer-events-none hidden pointer-coarse:block',
  'peer-checked:border-accent peer-checked:bg-accent peer-indeterminate:border-accent peer-indeterminate:bg-accent',
  'peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-1 peer-focus-visible:ring-offset-background',
  'peer-disabled:opacity-50'
);

export interface CheckboxProps extends Omit<React.ComponentProps<'input'>, 'type'> {
  /** Some but not all of what this box stands for is ticked. */
  indeterminate?: boolean;
  /** A 44px hit area on touch screens, the box drawn the same size. For rows and lists. */
  touchTarget?: boolean;
}

export function Checkbox({
  className,
  indeterminate = false,
  touchTarget = false,
  ref,
  ...props
}: CheckboxProps) {
  const attach = (element: HTMLInputElement | null) => {
    if (element) element.indeterminate = indeterminate;
    if (typeof ref === 'function') ref(element);
    else if (ref) ref.current = element;
  };

  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <input
        type="checkbox"
        ref={attach}
        className={cn(
          'peer cursor-pointer appearance-none',
          BOX,
          BOX_OFF,
          STATE_ON,
          FOCUS,
          'disabled:cursor-not-allowed disabled:opacity-50',
          touchTarget && TOUCH_INPUT
        )}
        {...props}
      />
      {touchTarget && <span aria-hidden="true" className={TOUCH_BOX} />}
      <Check
        aria-hidden="true"
        strokeWidth={3}
        className={cn(GLYPH, 'hidden peer-checked:block peer-indeterminate:hidden')}
      />
      <Minus
        aria-hidden="true"
        strokeWidth={3}
        className={cn(GLYPH, 'hidden peer-indeterminate:block')}
      />
    </span>
  );
}

/**
 * The same box as a picture, for a row that is itself the button.
 *
 * A real input inside a `<button>` would be a second interactive element
 * nested in the first, reachable by Tab and announced twice; the row carries
 * `aria-pressed` and this only shows it.
 */
export function CheckboxMark({
  checked,
  indeterminate = false,
  className,
}: {
  checked: boolean;
  indeterminate?: boolean;
  className?: string;
}) {
  const isOn = checked || indeterminate;
  return (
    <span
      aria-hidden="true"
      className={cn(BOX, isOn ? BOX_ON : BOX_OFF, 'flex items-center justify-center', className)}
    >
      {indeterminate ? (
        <Minus strokeWidth={3} className="size-3" />
      ) : checked ? (
        <Check strokeWidth={3} className="size-3" />
      ) : null}
    </span>
  );
}
