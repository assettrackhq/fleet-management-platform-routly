import { cn } from './cn';

/**
 * The brand mark: a route, not a truck.
 *
 * It was lucide's `Truck` on a green tile — the same drawing the navigation
 * uses for "Vehicles", the table uses for an empty fleet and the map uses for a
 * unit. A mark that is also a content icon cannot mark anything; in the sidebar
 * it sat eleven pixels above an identical truck in the nav list.
 *
 * What replaced it is what the product actually draws: a trip. An origin, one
 * turn, a destination — the same shape a route takes on the map, from the same
 * geometry the polyline uses. It survives 16px because it is three primitives
 * and no interior detail, and it is nobody else's icon.
 *
 * Five places drew this brand from scratch at five different sizes and corner
 * radii — sidebar, top bar, sign-in, the signed-in header, the loading screen.
 * They all call this now. The two that cannot import React — `favicon.svg` and
 * the pre-paint shell in `index.html` — carry the same path data by hand, so a
 * change to the geometry here has to be copied there.
 */

interface LogoProps {
  /** The tile's edge. 28px in the top bar, 32px in the rail, 36px signed out. */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZES = {
  sm: 'size-7',
  md: 'size-8',
  lg: 'size-9',
} as const;

/**
 * The glyph on its own, unboxed — for a ground that is already the brand, or
 * for the loading spinner, where a tile inside a ring reads as two rings.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Origin. Filled, because where you left from is settled. */}
      <circle cx="6" cy="18" r="2.5" fill="currentColor" stroke="none" />
      {/* The leg between them: up, one rounded turn, across. The turn is what
          stops this reading as an arrow. */}
      <path d="M6 15.5V10a3 3 0 0 1 3-3h2.5" />
      {/* Destination. Open, because where you are going is a geofence — and
          because two filled dots would read as a dumbbell. */}
      <circle cx="15.5" cy="7" r="3" />
    </svg>
  );
}

export function Logo({ size = 'md', className }: LogoProps) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-lg bg-primary p-1.5',
        SIZES[size],
        className
      )}
    >
      <LogoMark className="size-full text-primary-foreground" />
    </span>
  );
}
