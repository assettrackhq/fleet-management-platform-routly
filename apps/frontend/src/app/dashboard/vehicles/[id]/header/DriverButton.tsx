import { UserRound } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Popover, PopoverContent, PopoverTrigger } from '@/components/ui';
import { useAssignDriverToVehicle, useUnassignDriverFromVehicle } from '@/hooks';
import { DriverSelect } from '../../../components';

interface DriverButtonProps {
  vehicleId: string;
  driverId: string | null;
}

/** "Assign driver": the picker the old details card had, behind one header button. */
export function DriverButton({ vehicleId, driverId }: DriverButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const assign = useAssignDriverToVehicle();
  const unassign = useUnassignDriverFromVehicle();

  const change = async (next: string | null) => {
    try {
      if (next) {
        await assign.mutateAsync({ vehicleId, driverId: next });
        toast.success(t('vehicles.driverAssigned'));
      } else {
        await unassign.mutateAsync(vehicleId);
        toast.success(t('vehicles.driverUnassigned'));
      }
      setOpen(false);
    } catch {
      toast.error(next ? t('vehicles.assignFailed') : t('vehicles.unassignFailed'));
    }
  };

  const label = driverId ? t('vehicles.changeDriver') : t('trips.assignDriver');
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" aria-label={label} title={label}>
          <UserRound />
          <span className="hidden lg:inline">{t('vehiclePage.actions.driver')}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3">
        <p className="mb-2 text-sm font-medium text-foreground">{label}</p>
        <DriverSelect value={driverId} onChange={change} allowClear={Boolean(driverId)} />
      </PopoverContent>
    </Popover>
  );
}
