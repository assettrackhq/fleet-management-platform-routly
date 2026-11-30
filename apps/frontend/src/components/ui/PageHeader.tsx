import { PageHeader as SharedPageHeader } from '@routly/ui';
import { Link, useRouterState } from '@tanstack/react-router';
import type { LucideIcon } from 'lucide-react';
import { ArrowLeft, Settings, User } from 'lucide-react';
import type { ReactNode } from 'react';
import { SIDEBAR_NAV } from '@/components/layout/navItems';

/**
 * The title block every page opens with, drawn as FleetSight's: the section's
 * own glyph beside a 17px title, the actions opposite, and on a detail screen
 * a back link above the title — on a phone it is the first thing under the
 * thumb.
 *
 * The markup is `@routly/ui`'s, so the console's pages open the same way. What
 * stays here is the half that knows this app: the glyph comes from the
 * navigation unless the page names one, so a page wears the same icon here as
 * it does in the rail without repeating it, and the back link is this router's.
 */

/**
 * A back link names itself in the reader's language, so the label is required
 * whenever there is a destination; there is no English fallback.
 */
export type PageHeaderBack =
  | {
      /** Renders a back link to this route above the title. */
      backTo: string;
      backLabel: string;
    }
  | { backTo?: undefined; backLabel?: undefined };

interface PageHeaderBaseProps {
  title: string;
  /** One short line beside the title — a count, or what the page is for. */
  description?: ReactNode;
  /** Overrides the glyph the navigation gives this route. */
  icon?: LucideIcon;
  /** Buttons and controls, right-aligned. Wrap on narrow screens. */
  actions?: ReactNode;
  className?: string;
}

type PageHeaderProps = PageHeaderBaseProps & PageHeaderBack;

/**
 * The rail's entries, plus the two screens reached from the account menu. A
 * screen a rail entry also lights up for (vehicle groups, under Vehicles)
 * wears that entry's glyph.
 */
type RailEntry = { to?: string; icon: LucideIcon; alsoActiveOn?: string[] };

const RAIL = SIDEBAR_NAV.flatMap((node): RailEntry[] => node.items ?? [node]);

const ENTRIES: RailEntry[] = [
  ...RAIL,
  ...RAIL.flatMap((entry) =>
    (entry.alsoActiveOn ?? [])
      .filter((to) => to !== '/dashboard/vehicles/')
      .map((to) => ({ to, icon: entry.icon }))
  ),
  { to: '/dashboard/settings', icon: Settings },
  { to: '/dashboard/profile', icon: User },
];

/** The map lives at the root, so it matches itself only, never as a prefix. */
const matches = (pathname: string, to?: string) =>
  !!to && (pathname === to || (to !== '/dashboard' && pathname.startsWith(`${to}/`)));

/** The rail's entry for this path: the longest `to` the path starts with. */
function useNavIcon(): LucideIcon | undefined {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return ENTRIES.filter((e) => matches(pathname, e.to)).sort(
    (a, b) => (b.to?.length ?? 0) - (a.to?.length ?? 0)
  )[0]?.icon;
}

export function PageHeader({
  title,
  description,
  icon,
  backTo,
  backLabel,
  actions,
  className,
}: PageHeaderProps) {
  const navIcon = useNavIcon();

  return (
    <SharedPageHeader
      title={title}
      description={description}
      icon={icon ?? navIcon}
      actions={actions}
      className={className}
      back={
        backTo ? (
          <Link
            to={backTo}
            aria-label={backLabel}
            className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground md:min-h-0"
          >
            <ArrowLeft className="size-3.5" /> {backLabel}
          </Link>
        ) : null
      }
    />
  );
}
