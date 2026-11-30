import { Link } from '@tanstack/react-router';
import { PanelLeft, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { shortcutHint } from '@/components/command';
import { Button, Logo } from '@/components/ui';
import { cn } from '@/lib/utils';
import { SidebarFooter } from './SidebarFooter';
import { SidebarNav } from './SidebarNav';

/**
 * The navigation rail, drawn the way FleetSight draws it: the brand tile with
 * the product and its tagline, a search field, every group of destinations
 * open under its label, and the session controls at the foot.
 *
 * Collapsed it becomes an icon rail — the same tree at a narrower width, never
 * an empty column — and the brand tile is the control that opens it again.
 */

interface SidebarProps {
  isCollapsed: boolean;
  /** Set on the mobile drawer, where collapsing makes no sense. */
  isDrawer?: boolean;
  onToggle?: () => void;
  onOpenSearch: () => void;
  onNavigate?: () => void;
}

const IS_DEMO = import.meta.env.VITE_DEMO === 'true';

export function Sidebar({
  isCollapsed,
  isDrawer,
  onToggle,
  onOpenSearch,
  onNavigate,
}: SidebarProps) {
  const { t } = useTranslation();
  const collapsed = isCollapsed && !isDrawer;

  return (
    <aside
      className={cn(
        'flex h-full shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar',
        'transition-[width] duration-200 ease-out',
        collapsed ? 'w-sidebar-collapsed' : 'w-sidebar'
      )}
    >
      <div className={cn('flex items-center gap-2 py-3', collapsed ? 'justify-center' : 'px-3')}>
        {collapsed ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label={t('nav.expandSidebar')}
            title={t('nav.expandSidebar')}
            className="rounded-lg transition-transform duration-200 ease-out hover:scale-105 active:scale-95"
          >
            <Logo />
          </button>
        ) : (
          <>
            <Link
              to="/dashboard"
              onClick={onNavigate}
              aria-label={t('common.brand')}
              className="flex min-h-11 min-w-0 flex-1 items-center gap-2"
            >
              <Logo className="transition-transform duration-200 ease-out hover:scale-105" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-semibold text-sidebar-foreground">
                  {t('common.brand')}
                </span>
                <span className="block truncate text-2xs text-muted-foreground">
                  {t('nav.brandTagline')}
                </span>
              </span>
            </Link>
            {isDrawer ? null : (
              <Button
                variant="ghost"
                size="icon"
                onClick={onToggle}
                aria-label={t('nav.collapseSidebar')}
                title={t('nav.collapseSidebar')}
              >
                <PanelLeft />
              </Button>
            )}
          </>
        )}
      </div>

      <div className={cn('pb-2', collapsed ? 'flex justify-center px-2' : 'px-3')}>
        {collapsed ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenSearch}
            aria-label={t('command.title')}
            title={t('command.title')}
          >
            <Search />
          </Button>
        ) : (
          // Looks like the field it opens: a shortcut nobody is told about is a
          // shortcut nobody uses, so it wears the keys.
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label={t('command.title')}
            className={cn(
              'relative flex h-control w-full items-center rounded-lg border border-border bg-card pr-2 pl-9',
              'text-base text-muted-foreground transition-[border-color,box-shadow] duration-150',
              'hover:border-input focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 focus-visible:outline-none'
            )}
          >
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <span className="flex-1 truncate text-left">{t('command.trigger')}</span>
            <kbd className="rounded-md border border-border px-1.5 py-0.5 font-sans text-2xs">
              {shortcutHint()}
            </kbd>
          </button>
        )}
      </div>

      <SidebarNav isCollapsed={collapsed} onNavigate={onNavigate} />

      {IS_DEMO && !collapsed ? (
        <div className="px-3 pb-3">
          <div className="rounded-lg border border-border bg-linear-to-br from-accent/12 to-chart-2/12 p-3">
            <p className="text-sm font-medium">{t('nav.demoTitle')}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{t('nav.demoBody')}</p>
          </div>
        </div>
      ) : null}

      <SidebarFooter isCollapsed={collapsed} onNavigate={onNavigate} />
    </aside>
  );
}
