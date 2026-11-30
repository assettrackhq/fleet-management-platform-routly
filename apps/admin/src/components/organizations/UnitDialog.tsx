import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@routly/ui';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FormModal } from '@/components/ui/FormModal';
import { useCreateVehicle, useUpdateVehicle, type VehicleInput } from '@/hooks/useAdminVehicles';
import type { AdminVehicle, AssetClass } from '@/lib/types';
import { RelationSelect } from './RelationSelect';
import {
  NUMBER_FIELDS,
  number,
  stateFrom,
  TEXT_FIELDS,
  text,
  type UnitFormState,
} from './unitFields';

interface UnitDialogProps {
  organizationId: string;
  /** Null creates a unit; a vehicle edits that one. */
  vehicle: AdminVehicle | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: { id: string; name: string }[];
  drivers: { id: string; name: string }[];
}

/** Every property of a unit, in one form — create and edit are the same fields. */
export function UnitDialog({
  organizationId,
  vehicle,
  open,
  onOpenChange,
  groups,
  drivers,
}: UnitDialogProps) {
  const [form, setForm] = useState<UnitFormState>(() => stateFrom(vehicle));

  const createVehicle = useCreateVehicle(organizationId);
  const updateVehicle = useUpdateVehicle(organizationId);
  const isPending = createVehicle.isPending || updateVehicle.isPending;

  useEffect(() => {
    if (open) setForm(stateFrom(vehicle));
  }, [open, vehicle]);

  const set = (key: string, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name?.trim() || !form.plateNumber?.trim()) {
      toast.error('A name and a plate number are required');
      return;
    }

    const payload: VehicleInput = {
      name: form.name.trim(),
      plateNumber: form.plateNumber.trim(),
      assetClass: form.assetClass,
      brand: text(form.brand),
      model: text(form.model),
      color: text(form.color),
      vin: text(form.vin),
      year: number(form.year),
      fuelTankVolume: number(form.fuelTankVolume),
      initialMileage: number(form.initialMileage),
      speedLimit: number(form.speedLimit),
      groupId: text(form.groupId),
      driverId: text(form.driverId),
    };

    try {
      if (vehicle) {
        await updateVehicle.mutateAsync({ id: vehicle.id, ...payload });
        toast.success(`${payload.name} updated`);
      } else {
        await createVehicle.mutateAsync(payload);
        toast.success(`${payload.name} created`);
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(vehicle ? 'Could not update the unit' : 'Could not create the unit', {
        description: error instanceof Error ? error.message : 'Something went wrong',
      });
    }
  };

  return (
    <FormModal
      open={open}
      onClose={() => onOpenChange(false)}
      title={vehicle ? `Edit ${vehicle.name}` : 'New unit'}
      description="Tracker identity is managed on the device, or through partner allocation."
      onSubmit={submit}
      submitLabel={vehicle ? 'Save' : 'Create'}
      isPending={isPending}
      className="sm:max-w-2xl"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {[...TEXT_FIELDS, ...NUMBER_FIELDS].map((field) => (
          <div key={field.key} className="space-y-2">
            <Label htmlFor={`unit-${field.key}`}>{field.label}</Label>
            <Input
              id={`unit-${field.key}`}
              type={NUMBER_FIELDS.includes(field) ? 'number' : 'text'}
              value={form[field.key] ?? ''}
              onChange={(event) => set(field.key, event.target.value)}
              placeholder={field.placeholder}
            />
          </div>
        ))}

        <div className="space-y-2">
          <Label htmlFor="unit-class">Asset class</Label>
          <Select
            value={form.assetClass}
            onValueChange={(value) => set('assetClass', value as AssetClass)}
          >
            <SelectTrigger id="unit-class">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="POWERED">Powered</SelectItem>
              <SelectItem value="UNPOWERED">Unpowered</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <RelationSelect
          id="unit-group"
          label="Group"
          value={form.groupId ?? ''}
          options={groups}
          onChange={(value) => set('groupId', value)}
        />
        <RelationSelect
          id="unit-driver"
          label="Driver"
          value={form.driverId ?? ''}
          options={drivers}
          onChange={(value) => set('driverId', value)}
        />
      </div>
    </FormModal>
  );
}
