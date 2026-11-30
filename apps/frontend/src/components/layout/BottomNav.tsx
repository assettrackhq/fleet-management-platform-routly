import { Link } from '@tanstack/react-router';
import { MoreHorizontal } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { barNav } from '@/components/layout/navItems';
import { useModules } from '@/hooks';
import { useRole } from '@/hooks/useRole';
import { cn } from '@/lib/utils';
import { useIsActive } from './navActive';

/**
 * The everyday destinations, one tap away.
 *
 * On a phone the rail lives behind a hamburger, so every move between screens
 * was two taps and a full-screen drawer in between — open the menu, find the
 * row, watch it slide away again. The rail is still there for everything else;
 * this is the four places a driver's dispatcher actually moves between during
 * a shift.
 *
 * Taken from the same `visibleNav` the rail uses, so a module switched off or a
 * destination above this user's role disappears from both without a second list
 * to keep in step. The bar's four are marked `isInBar` in the model; the rest
 * of the workspace and the Setup group stay in the rail.
 */
export function BottomNav({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { t } = useTranslation();
  const { role } = useRole();
  const { modules } = useModules();
  const isActive = useIsActive();

  const primary = useMemo(() => barNav(role, modules), [role, modules]);

  if (primary.length === 0) return null;

  return (
    <nav
      // `pb-[--safe-bottom]` and not a fixed number: on a phone with a home
      // indicator the last few pixels are not tappable, and a bar that ends at
      // the screen edge puts its labels under it.
      className="flex shrink-0 items-stretch border-t border-border bg-card pb-[var(--safe-bottom)] md:hidden"
      aria-label={t('nav.openMenu')}
    >
      {primary.map((node) => {
        const active = isActive({ to: node.to!, alsoActiveOn: node.alsoActiveOn });
        const Icon = node.icon;

        return (
          <Link
            key={node.to}
            to={node.to!}
            aria-current={active ? 'page' : undefined}
            className={cn(
              // `min-h-14` rather than the 44px floor: a bar at the bottom edge
              // of a phone is reached with the thumb at full stretch, where
              // accuracy is worst.
              'flex min-h-touch-lg flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-2xs',
              'transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2',
              active ? 'text-accent' : 'text-muted-foreground'
            )}
          >
            <Icon className={cn('h-5 w-5', active && 'stroke-[2.25]')} />
            <span className="max-w-full truncate">{t(`nav.${node.labelKey}` as never)}</span>
          </Link>
        );
      })}

      {/* Everything else — reports and setup — still lives in the rail. */}
      <button
        type="button"
        onClick={onOpenMenu}
        className="flex min-h-touch-lg flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-2xs text-muted-foreground transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        <MoreHorizontal className="h-5 w-5" />
        <span className="max-w-full truncate">{t('nav.more')}</span>
      </button>
    </nav>
  );
}
