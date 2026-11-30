import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox, Input } from '@/components/ui';
import { FieldMessage } from './FieldMessage';
import type { GeofenceFormInput } from './types';

export function AlertSettingsFields() {
  const { t } = useTranslation();
  const {
    register,
    formState: { errors },
  } = useFormContext<GeofenceFormInput>();
  const minDwellId = useId();
  const maxDwellId = useId();
  const speedLimitId = useId();

  return (
    <div className="p-3 bg-secondary/30 rounded-md space-y-3">
      <p className="text-sm font-medium">{t('geofences.alertSettings')}</p>
      <div className="flex items-center gap-6">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox {...register('alertOnEnter')} />
          {t('geofences.alertOnEnter')}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox {...register('alertOnExit')} />
          {t('geofences.alertOnExit')}
        </label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor={minDwellId} className="block text-xs text-muted-foreground mb-1">
            {t('geofences.minDwell')}
          </label>
          <Input
            id={minDwellId}
            className="w-full"
            type="number"
            {...register('alertMinDwell')}
            placeholder={t('common.examplePlaceholder', { value: 5 })}
          />
          <FieldMessage error={errors.alertMinDwell} />
        </div>
        <div>
          <label htmlFor={maxDwellId} className="block text-xs text-muted-foreground mb-1">
            {t('geofences.maxDwell')}
          </label>
          <Input
            id={maxDwellId}
            className="w-full"
            type="number"
            {...register('alertMaxDwell')}
            placeholder={t('common.examplePlaceholder', { value: 60 })}
          />
          <FieldMessage error={errors.alertMaxDwell} />
        </div>
        <div>
          <label htmlFor={speedLimitId} className="block text-xs text-muted-foreground mb-1">
            {t('geofences.speedLimitKmh')}
          </label>
          <Input
            id={speedLimitId}
            className="w-full"
            type="number"
            {...register('speedLimit')}
            placeholder={t('common.examplePlaceholder', { value: 30 })}
          />
          <FieldMessage error={errors.speedLimit} />
        </div>
      </div>
    </div>
  );
}
