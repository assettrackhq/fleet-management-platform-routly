import { useRouterState } from '@tanstack/react-router';
import type { NavEntry } from '@/components/layout/navItems';

/**
 * Which row the current route belongs to.
 *
 * A plain prefix match would light the map up everywhere: it lives at the
 * dashboard root, so `/dashboard/trips` starts with its path too.
 */
export function useIsActive() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (entry: Pick<NavEntry, 'to' | 'alsoActiveOn'>) => {
    if (entry.to === '/dashboard') {
      return (
        pathname === '/dashboard' ||
        // A vehicle's own page is reached from the map; the fleet's setup
        // screens under the same prefix belong to Vehicles.
        (pathname.startsWith('/dashboard/vehicles/') &&
          !pathname.includes('/manage') &&
          !pathname.includes('/groups'))
      );
    }
    if (pathname.startsWith(entry.to)) return true;
    return (entry.alsoActiveOn ?? []).some((p) => pathname.startsWith(p));
  };
}
