import { cn } from './cn';

/**
 * Loading placeholder.
 *
 * A sweep rather than a pulse. `--animate-shimmer` and its keyframes have been
 * in `globals.css` since the theme was written and were used exactly nowhere;
 * what shipped was `animate-pulse`, which fades the whole block in and out and
 * reads at a glance like a control that is disabled, or like something that
 * failed and is retrying. A sweep only ever moves in one direction, so it says
 * "still arriving" and nothing else.
 *
 * The sweep is a child rather than a background-position animation because
 * animating `background-position` on a gradient is a paint on every frame;
 * a transformed overlay is composited.
 *
 * `prefers-reduced-motion` is handled globally in `base.css`, which cuts every
 * animation to 0.01ms — the block stays, the movement stops.
 */
function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('relative overflow-hidden rounded-md bg-muted animate-pulse', className)}
      {...props}
    >
      <div
        className={cn(
          'animate-shimmer absolute inset-0 -translate-x-full',
          'bg-linear-to-r from-transparent via-foreground/6 to-transparent'
        )}
      />
    </div>
  );
}

export { Skeleton };
