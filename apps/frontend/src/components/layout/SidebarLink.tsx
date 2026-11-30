import { NAV_GLYPH, NAV_ROW, navLabel, navRowLayout, navRowState } from '@routly/ui';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { NavEntry } from '@/components/layout/navItems';
import { cn } from '@/lib/utils';

interface SidebarLinkProps {
  entry: NavEntry;
  isActive: boolean;
  /** Icons only, labels hidden — the rail is collapsed. */
  isCollapsed: boolean;
  onNavigate?: () => void;
}

/** One destination in the rail. */
export function SidebarLink({ entry, isActive, isCollapsed, onNavigate }: SidebarLinkProps) {
  const { t } = useTranslation();
  const Icon = entry.icon;
  const label = t(`nav.${entry.labelKey}` as never);

  return (
    <li>
      <Link
        to={entry.to}
        onClick={onNavigate}
        title={isCollapsed ? label : undefined}
        aria-label={isCollapsed ? label : undefined}
        aria-current={isActive ? 'page' : undefined}
        className={cn(NAV_ROW, navRowLayout(isCollapsed), navRowState(isActive))}
      >
        <Icon className={cn(NAV_GLYPH, isActive && 'scale-110')} />
        {/* The accent marker sits in the rail's gutter, outside the row. */}
        {isActive ? (
          <span className="absolute top-1.5 bottom-1.5 -left-2 w-0.5 rounded-full bg-sidebar-primary" />
        ) : null}
        <span className={navLabel(isCollapsed, isCollapsed ? undefined : 'flex-1')}>{label}</span>
      </Link>
    </li>
  );
}
