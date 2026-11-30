import * as SwitchPrimitive from '@radix-ui/react-switch';
import type * as React from 'react';
import { cn } from './cn';

/**
 * The track was `emerald-600` on and `zinc-600` off, with a `white` thumb.
 * Three colours from Tailwind's own palette, none of them the product's: the
 * "on" green was a different green from `--primary`, so a row of switches in
 * the settings screen disagreed with every button beside them and did not move
 * when the palette was rotated; and `zinc-600` is a dark grey, which on a light
 * page read as a heavy black pill rather than as an empty control.
 *
 * On is the brand, off is `--input` — the same grey that draws the edge of a
 * text field, which is what an empty control looks like here — and the thumb is
 * the page itself. The thumb clears 3:1 on both tracks in both modes, which is
 * what WCAG 1.4.11 asks of the part that carries the state.
 */
function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full p-0.5',
        'transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'data-[state=checked]:bg-accent',
        'data-[state=unchecked]:bg-input',
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'pointer-events-none block size-4 rounded-full shadow-xs',
          'transition-transform data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0',
          'data-[state=unchecked]:bg-card data-[state=checked]:bg-accent-foreground'
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
