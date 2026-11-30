import { useNavigate, useRouter } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import type { LiveVehicle, VehicleResponse } from '@/lib/api';
import { formatDuration } from '@/lib/formatters';
import { StatusBadge } from '../../../components/StatusBadge';
import { StatusLine } from './StatusLine';

interface VehicleHeaderProps {
  vehicle: VehicleResponse;
  live?: LiveVehicle;
  /** When the current status began, if anything says. */
  since: Date | null;
  actions?: ReactNode;
}

/**
 * The page's header: name, plate, class and status on one line, the status
 * line under it, the actions opposite. No card around it — it is the page's
 * title, not a block on it.
 */
export function VehicleHeader({ vehicle, live, since, actions }: VehicleHeaderProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const navigate = useNavigate();
  const now = useNow(30_000);

  const assetClass = live?.assetClass ?? vehicle.assetClass;
  const towed = assetClass === 'UNPOWERED';
  // The badge reads the fleet's vocabulary, where a parked vehicle is "stopped".
  const status = live ? (live.status === 'parked' ? 'stopped' : live.status) : undefined;
  const speed = typeof live?.sensors.speed === 'number' ? live.sensors.speed : null;
  const driver = live?.driver ?? vehicle.driver ?? null;
  const forSeconds = since ? Math.max(0, (now - since.getTime()) / 1000) : null;

  // Back to wherever the reader came from (spec V12); a page opened from a
  // link has no in-app history to go back through, so it lands on the fleet list.
  const goBack = () => {
    if (router.history.canGoBack()) router.history.back();
    else void navigate({ to: '/dashboard' });
  };

  return (
    <header className="flex flex-wrap items-start gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-1 basis-96 items-start gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={goBack}
          aria-label={t('vehiclePage.back')}
          className="-ml-2 shrink-0"
        >
          <ArrowLeft />
        </Button>
        <div className="min-w-0 space-y-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h1 className="truncate text-xl font-semibold text-foreground">{vehicle.name}</h1>
            {vehicle.plateNumber && vehicle.plateNumber !== vehicle.name ? (
              <span className="text-sm text-muted-foreground tabular-nums">
                {vehicle.plateNumber}
              </span>
            ) : null}
            <Badge variant="secondary">
              {t(`vehiclePage.assetClass.${assetClass ?? 'POWERED'}`)}
            </Badge>
            {status ? (
              <StatusBadge
                status={status}
                assetClass={assetClass}
                suffix={forSeconds !== null ? formatDuration(forSeconds) : undefined}
              />
            ) : null}
          </div>
          <StatusLine
            status={live?.status}
            speed={speed}
            place={live?.place?.label ?? null}
            driver={driver ? { id: driver.id, name: driver.name } : null}
            lastSeen={live?.lastSeen ?? vehicle.lastPosition?.timestamp}
            towed={towed}
          />
        </div>
      </div>
      {actions ? (
        <div className="no-scrollbar flex items-center gap-2 *:shrink-0 max-sm:-mx-4 max-sm:w-[calc(100%+2rem)] max-sm:overflow-x-auto max-sm:px-4">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
