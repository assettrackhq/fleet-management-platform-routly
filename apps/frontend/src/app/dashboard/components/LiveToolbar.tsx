import { Link } from '@tanstack/react-router';
import { MapPinHouse } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConnectionIndicator } from '@/components/ApiConnectionMonitor';
import { buttonVariants } from '@/components/ui';
import type { FleetStreamStatus } from '@/lib/fleetStream';
import { formatNumber } from '@/lib/locale';
import { cn } from '@/lib/utils';
import type { DashboardView } from '../hooks';
import { ChartIcon } from './Icons';
import { ViewModeToggle } from './ViewModeToggle';

interface LiveToolbarProps {
  view: DashboardView;
  onViewChange: (view: DashboardView) => void;
  /** Units in the fleet, as the summary or the list reports it. */
  total: number;
  /** The live socket's state: a dot while it streams, a notice while it heals. */
  streamStatus: FleetStreamStatus;
}

/**
 * The Live page's toolbar: title, unit count, view toggle, actions.
 *
 * Stacked until the toolbar itself is wide enough, then one row. The controls
 * need about 580px and the title another 160, so the row only works past
 * roughly 830px of usable width — and the window is not what supplies it.
 * `sm:flex-row` measured the window, so at 1024px with the 240px sidebar this
 * became a 736px row holding 780px of content: the title broke in two, "Map",
 * "Units" and "Drivers" each split apart, and "Create report" did the same. A
 * container query measures the toolbar, so it also follows the sidebar
 * collapsing.
 */
export function LiveToolbar({ view, onViewChange, total, streamStatus }: LiveToolbarProps) {
  const { t } = useTranslation();
  const live = streamStatus === 'live';
  return (
    <div className="@container shrink-0">
      {/* The units and drivers views open with padding of their own; the map
          is edge to edge, so without this the toolbar sat on the map's top
          edge and the zoom buttons touched "Create report". */}
      <div
        className={cn(
          'flex flex-col gap-3 px-4 pt-4 sm:px-5 sm:pt-5 @4xl:flex-row @4xl:items-center @4xl:justify-between',
          view === 'map' && 'border-b border-border pb-4 sm:pb-5'
        )}
      >
        {/* One line, not two. The count is a fact about the page, not a
            subtitle under its name, and stacking them made the bar 76px tall
            on every screen in the app. */}
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="flex min-w-0 items-center gap-2 text-xl font-semibold text-foreground">
            <MapPinHouse className="size-[18px] shrink-0 text-muted-foreground" />
            <span className="truncate">{t('nav.live')}</span>
          </h1>
          <p className="shrink-0 text-sm text-muted-foreground tabular-nums">
            {formatNumber(total)} {t('common.vehicleUnit', { count: total })}
          </p>
          <ConnectionIndicator />
        </div>
        <div className="flex shrink-0 items-center gap-2 @4xl:gap-3">
          <ViewModeToggle value={view} onChange={onViewChange} />
          {/* The stream owns the freshness now, so there is nothing to press:
              a dot while positions flow in, a notice while the socket heals. */}
          <span
            role="status"
            className="flex min-h-11 items-center gap-1.5 px-1 text-xs whitespace-nowrap text-muted-foreground"
          >
            <span
              aria-hidden
              className={cn(
                'size-2 rounded-full',
                live ? 'bg-success' : 'animate-pulse bg-warning'
              )}
            />
            {live ? t('dashboard.live') : t('dashboard.reconnecting')}
          </span>
          <Link
            to="/dashboard/reports"
            // A link styled as the page's primary action, so it takes the
            // button floor rather than the height of the icon inside it.
            className={buttonVariants({ size: 'sm' })}
          >
            <ChartIcon className="size-4" />
            <span className="hidden whitespace-nowrap sm:inline">
              {t('dashboard.createReport')}
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
