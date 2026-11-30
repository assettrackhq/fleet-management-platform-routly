import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatSpeed, formatTimeAgo } from '@/lib/formatters';
import { type FleetRow, rowSpeed } from '../fleet-table';
import { StateChips } from '../StateChips';

interface CompactVehicleCardProps {
  vehicle: FleetRow;
  onBack: () => void;
}

export function CompactVehicleCard({ vehicle, onBack }: CompactVehicleCardProps) {
  const { t } = useTranslation();
  return (
    <div className="px-3 pb-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('replay.backToVehicles')}
          className="flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-muted"
        >
          <ArrowLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">{vehicle.name}</h2>
          <p className="text-xs text-muted-foreground">{vehicle.plateNumber || '—'}</p>
        </div>
        <span className="text-sm tabular-nums">{formatSpeed(rowSpeed(vehicle) ?? 0)}</span>
      </div>
      <StateChips
        live={vehicle.live}
        status={vehicle.status}
        assetClass={vehicle.assetClass}
        className="mt-1"
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {t('fleet.lastSeen')}:{' '}
          {formatTimeAgo(vehicle.live?.lastSeen ?? vehicle.lastSeen ?? '') ?? '—'}
        </p>
        <Link
          to="/dashboard/vehicles/$id"
          params={{ id: vehicle.id }}
          className="flex min-h-11 shrink-0 items-center text-sm text-accent"
        >
          {t('fleet.openVehicle')}
        </Link>
      </div>
    </div>
  );
}
