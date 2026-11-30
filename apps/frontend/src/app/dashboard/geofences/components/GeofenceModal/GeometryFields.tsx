import { useId } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui';
import { FieldMessage } from './FieldMessage';
import type { GeofenceFormInput } from './types';

export function GeometryFields() {
  const { t } = useTranslation();
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<GeofenceFormInput>();
  const selectedType = useWatch({ control, name: 'type' });
  const fieldId = useId();
  if (selectedType !== 'CIRCLE') {
    return (
      <>
        <p className="text-xs text-muted-foreground">{t('geofences.polygonHint')}</p>
        {/* The shared polygon schema speaks English sentences, not keys, so
          the form shows one translated line rather than its message. */}
        {errors.geometry ? (
          <p role="alert" className="text-xs text-error">
            {t('geofences.geometryInvalid')}
          </p>
        ) : null}
      </>
    );
  }

  return (
    <div className="p-3 bg-secondary/30 rounded-md space-y-3">
      <p className="text-sm font-medium">{t('geofences.circleGeometry')}</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor={`${fieldId}-lat`} className="block text-xs text-muted-foreground mb-1">
            {t('geofences.latitude')}
          </label>
          <Input
            id={`${fieldId}-lat`}
            className="w-full"
            type="number"
            step="any"
            {...register('centerLat')}
            placeholder="52.5200"
          />
          <FieldMessage error={errors.centerLat} />
        </div>
        <div>
          <label htmlFor={`${fieldId}-lon`} className="block text-xs text-muted-foreground mb-1">
            {t('geofences.longitude')}
          </label>
          <Input
            id={`${fieldId}-lon`}
            className="w-full"
            type="number"
            step="any"
            {...register('centerLon')}
            placeholder="13.4050"
          />
          <FieldMessage error={errors.centerLon} />
        </div>
        <div>
          <label htmlFor={`${fieldId}-radius`} className="block text-xs text-muted-foreground mb-1">
            {t('geofences.radiusM')}
          </label>
          <Input
            id={`${fieldId}-radius`}
            className="w-full"
            type="number"
            {...register('radius')}
            placeholder="500"
          />
          <FieldMessage error={errors.radius} />
        </div>
      </div>
    </div>
  );
}
