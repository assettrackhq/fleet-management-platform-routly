import type { ParseKeys } from 'i18next';
import { Save, User } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { DriverSelect } from '@/app/dashboard/components';
import { Button, Input, Label, SELECT_CONTROL } from '@/components/ui';
import { useOverrideTripDriver, useRole } from '@/hooks';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import type { TripDetailResponse, TripType, UpdateTripInput } from '@/lib/api';
import { formatNumber } from '@/lib/locale';
import { TRIP_TYPE_LABELS } from '../../types';

interface TripMetadataFormProps {
  trip: TripDetailResponse;
  onSave: (data: UpdateTripInput) => Promise<void>;
  isLoading: boolean;
}

export function TripMetadataForm({ trip, onSave, isLoading }: TripMetadataFormProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const { isAtLeast } = useRole();
  const [formData, setFormData] = useState({
    tripType: trip.tripType,
    tripCategory: trip.tripCategory || '',
    mileageRate: trip.mileageRate?.toString() || '',
  });

  const [isDirty, setIsDirty] = useState(false);

  // Reset form state when trip changes (BUG-008 fix)
  useResetOnChange([trip.id, trip.tripType, trip.tripCategory, trip.mileageRate], () => {
    setFormData({
      tripType: trip.tripType,
      tripCategory: trip.tripCategory || '',
      mileageRate: trip.mileageRate?.toString() || '',
    });
    setIsDirty(false);
  });

  // Driver override
  const overrideDriver = useOverrideTripDriver();
  const handleDriverChange = async (driverId: string | null) => {
    try {
      await overrideDriver.mutateAsync({ tripId: trip.id, driverId });
      toast.success(driverId ? t('vehicles.driverAssigned') : t('vehicles.driverUnassigned'));
    } catch {
      toast.error(t('trips.driverUpdateFailed'));
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setIsDirty(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      tripType: formData.tripType,
      tripCategory: formData.tripCategory || null,
      mileageRate: formData.mileageRate ? parseFloat(formData.mileageRate) : null,
    });
    setIsDirty(false);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-card border border-border rounded-md p-4">
      <h3 className="text-lg font-semibold mb-4">{t('trips.details')}</h3>

      <div className="space-y-4">
        <div>
          <Label htmlFor={`${fieldId}-driver`} className="flex items-center gap-2 mb-1">
            <User className="w-4 h-4" />
            {t('common.driver')}
          </Label>
          <DriverSelect
            id={`${fieldId}-driver`}
            value={trip.driverId ?? null}
            onChange={handleDriverChange}
            placeholder={t('trips.assignDriver')}
            allowClear={isAtLeast('MANAGER')}
            disabled={!isAtLeast('MANAGER') || overrideDriver.isPending}
          />
          {trip.driver && (
            <p className="text-xs text-muted-foreground mt-1">
              {t('trips.currentDriver', { name: trip.driver.name })}
              {trip.driver.phone && ` • ${trip.driver.phone}`}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor={`${fieldId}-trip-type`} className="block mb-1">
            {t('trips.tripType')}
          </Label>
          <select
            id={`${fieldId}-trip-type`}
            value={formData.tripType}
            onChange={(e) => handleChange('tripType', e.target.value)}
            className={SELECT_CONTROL}
          >
            {(Object.entries(TRIP_TYPE_LABELS) as [TripType, ParseKeys][]).map(([value, key]) => (
              <option key={value} value={value}>
                {t(key)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor={`${fieldId}-category`} className="block mb-1">
            {t('common.category')}
          </Label>
          <Input
            id={`${fieldId}-category`}
            className="w-full"
            type="text"
            value={formData.tripCategory}
            onChange={(e) => handleChange('tripCategory', e.target.value)}
            placeholder={t('trips.categoryPlaceholder')}
          />
        </div>

        <div>
          <Label htmlFor={`${fieldId}-mileage-rate`} className="block mb-1">
            {t('trips.mileageRate')}
          </Label>
          <Input
            id={`${fieldId}-mileage-rate`}
            className="w-full"
            type="number"
            step="0.01"
            value={formData.mileageRate}
            onChange={(e) => handleChange('mileageRate', e.target.value)}
            placeholder="0.58"
          />
          {formData.mileageRate && (
            <p className="text-xs text-muted-foreground mt-1">
              {t('trips.reimbursementLabel')} $
              {formatNumber(parseFloat(formData.mileageRate) * trip.distance, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          )}
        </div>

        <Button type="submit" disabled={!isDirty || isLoading}>
          <Save className="w-4 h-4" />
          {isLoading ? t('common.saving') : t('common.saveChanges')}
        </Button>
      </div>
    </form>
  );
}
