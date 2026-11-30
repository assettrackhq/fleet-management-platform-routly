import { useTranslation } from 'react-i18next';
import {
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { useVehicles } from '@/hooks';

interface PlanVehicleSelectProps {
  value: string;
  onChange: (vehicleId: string) => void;
  enabled: boolean;
}

/** Which machine a new plan belongs to — a plan never moves between machines. */
export function PlanVehicleSelect({ value, onChange, enabled }: PlanVehicleSelectProps) {
  const { t } = useTranslation();
  const { data: vehicles } = useVehicles({ limit: 200, isActive: true }, { enabled });

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="plan-vehicle">{t('common.vehicle')}</Label>
      {/* Radix's hidden native select reports "" while the options are still
        loading, which would wipe a preselected vehicle; nobody picks "". */}
      <Select value={value} onValueChange={(next) => next && onChange(next)}>
        <SelectTrigger id="plan-vehicle" className="min-h-[44px]">
          <SelectValue placeholder={t('maintenance.pickVehicle')} />
        </SelectTrigger>
        <SelectContent>
          {(vehicles?.data ?? []).map((vehicle) => (
            <SelectItem key={vehicle.id} value={vehicle.id}>
              {vehicle.name || vehicle.plateNumber}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
