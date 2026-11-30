import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { useRole } from '@/hooks';
import type { VehicleResponse } from '@/lib/api';
import { CommandMenu } from './CommandMenu';
import { DriverButton } from './DriverButton';
import { EditButton } from './EditButton';

interface HeaderActionsProps {
  vehicle: VehicleResponse;
  provider: string | null;
  isFetching: boolean;
  onOpenDevice: () => void;
  /** The overview's «Customize», in the slot the duplicate map link had. */
  customize?: ReactNode;
}

/**
 * The frequent actions in one place (spec V11). Commanding, reassigning and
 * editing are MANAGER and above, as the API has them; a USER keeps the refresh.
 * The route to the fleet map is the mini-map's own link, not a button here.
 */
export function HeaderActions({
  vehicle,
  provider,
  isFetching,
  onOpenDevice,
  customize,
}: HeaderActionsProps) {
  const { t } = useTranslation();
  const { isAtLeast } = useRole();
  const queryClient = useQueryClient();
  const canManage = isAtLeast('MANAGER');

  return (
    <>
      {canManage ? (
        <>
          <CommandMenu vehicleId={vehicle.id} provider={provider} onOpenDevice={onOpenDevice} />
          {vehicle.assetClass === 'UNPOWERED' ? null : (
            <DriverButton vehicleId={vehicle.id} driverId={vehicle.driverId ?? null} />
          )}
          <EditButton vehicle={vehicle} />
        </>
      ) : null}
      {customize}
      {/* Everything on the page is a query, so a refresh is every query refetched. */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => queryClient.invalidateQueries()}
        aria-label={t('vehicles.refreshOne')}
      >
        <RefreshCw className={isFetching ? 'animate-spin' : undefined} />
      </Button>
    </>
  );
}
