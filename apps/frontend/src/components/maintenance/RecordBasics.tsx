import { useTranslation } from 'react-i18next';
import type { RecordForm } from '@/components/maintenance/schemas';
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { useVehicles } from '@/hooks';
import type { MaintenancePlanView } from '@/lib/api';

interface RecordBasicsProps {
  form: RecordForm;
  onField: <K extends keyof RecordForm>(key: K, value: RecordForm[K]) => void;
  plans: MaintenancePlanView[];
  lockedVehicle: boolean;
}

/**
 * Who, what and when: the machine (locked for completions), the plan (or an
 * unplanned row), the service name, the date and the counter readings. The
 * readings arrive prefilled with the current ones — backdated work typed off
 * an invoice overwrites them.
 */
export function RecordBasics({ form, onField, plans, lockedVehicle }: RecordBasicsProps) {
  const { t } = useTranslation();
  const { data: vehicles } = useVehicles({ limit: 200, isActive: true });
  const vehiclePlans = plans.filter((plan) => plan.vehicleId === form.vehicleId);
  const nullable = (value: string) => (value === '' ? null : value);

  return (
    <>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="record-vehicle">{t('common.vehicle')}</Label>
          {lockedVehicle ? (
            <Input
              id="record-vehicle"
              disabled
              value={vehicles?.data.find((v) => v.id === form.vehicleId)?.name ?? form.vehicleId}
            />
          ) : (
            <Select value={form.vehicleId} onValueChange={(v) => onField('vehicleId', v)}>
              <SelectTrigger id="record-vehicle" className="min-h-[44px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(vehicles?.data ?? []).map((vehicle) => (
                  <SelectItem key={vehicle.id} value={vehicle.id}>
                    {vehicle.name || vehicle.plateNumber}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="record-plan">{t('maintenance.recordPlan')}</Label>
          <Select
            value={form.planId ?? 'none'}
            onValueChange={(v) => onField('planId', v === 'none' ? null : v)}
          >
            <SelectTrigger id="record-plan" className="min-h-[44px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t('maintenance.unplanned')}</SelectItem>
              {vehiclePlans.map((plan) => (
                <SelectItem key={plan.id} value={plan.id}>
                  {plan.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="record-name">{t('maintenance.service')}</Label>
        <Input
          id="record-name"
          value={form.name}
          onChange={(e) => onField('name', e.target.value)}
          required
        />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="record-date">{t('maintenance.performedAt')}</Label>
          <Input
            id="record-date"
            type="date"
            className="min-h-[44px]"
            value={form.performedAt}
            onChange={(e) => onField('performedAt', e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="record-km">{t('maintenance.odometerKm')}</Label>
          <Input
            id="record-km"
            type="number"
            min={0}
            value={form.odometerKm ?? ''}
            onChange={(e) =>
              onField('odometerKm', e.target.value === '' ? null : Number(e.target.value))
            }
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="record-hours">{t('maintenance.engineHours')}</Label>
          <Input
            id="record-hours"
            type="number"
            min={0}
            step="any"
            value={form.engineHours ?? ''}
            onChange={(e) =>
              onField('engineHours', e.target.value === '' ? null : Number(e.target.value))
            }
          />
        </div>
      </div>
      <p className="-mt-2 text-muted-foreground text-xs">{t('maintenance.recordKmHint')}</p>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="record-vendor">{t('maintenance.performer')}</Label>
          <Input
            id="record-vendor"
            value={form.vendor ?? ''}
            placeholder={t('maintenance.vendorPlaceholder')}
            onChange={(e) => onField('vendor', nullable(e.target.value))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="record-place">{t('maintenance.place')}</Label>
          <Input
            id="record-place"
            value={form.location ?? ''}
            placeholder={t('maintenance.placePlaceholder')}
            onChange={(e) => onField('location', nullable(e.target.value))}
          />
        </div>
      </div>
    </>
  );
}
