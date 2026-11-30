import type * as React from 'react';
import { cn } from './cn';

/**
 * The action row at the foot of a form modal.
 *
 * On a phone the sheet scrolls, and a Save button at the end of a long form
 * would scroll away with it. Below `md` this row sticks to the bottom of the
 * scrolling form, over a card-coloured strip, so the actions are always in
 * reach of a thumb — and above the keyboard, which shrinks the sheet. The
 * negative margins undo the form's `p-5` so the strip spans the full width;
 * a form with other padding passes its own through `className`.
 */
export function ModalFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'flex items-center justify-end gap-2 pt-1',
        'max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-5 max-md:-mb-5 max-md:border-t max-md:border-border max-md:bg-card max-md:px-5 max-md:py-3',
        className
      )}
      {...props}
    />
  );
}
