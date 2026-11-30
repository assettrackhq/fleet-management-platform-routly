import { GeofenceCategory } from '@routly/shared';
import type { ParseKeys } from 'i18next';
import { useId } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Input, Label, SELECT_CONTROL, TEXTAREA_CONTROL } from '@/components/ui';
import { ColorPicker } from '@/components/ui/ColorPicker';
import type { GeofenceFormInput } from './types';

export function BasicInfoFields() {
  const { t } = useTranslation();
  const fieldId = useId();
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<GeofenceFormInput>();
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor={`${fieldId}-name`} className="block mb-1">
            {t('common.name')} *
          </Label>
          <Input
            id={`${fieldId}-name`}
            className="w-full"
            {...register('name')}
            placeholder={t('geofences.namePlaceholder')}
          />
          {errors.name && (
            <p className="text-error text-xs mt-1">{t(errors.name.message as ParseKeys)}</p>
          )}
        </div>
        <Controller
          control={control}
          name="color"
          render={({ field }) => (
            <ColorPicker
              label={t('geofences.color')}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </div>

      <div>
        <Label htmlFor={`${fieldId}-description`} className="block mb-1">
          {t('common.description')}
        </Label>
        <textarea
          id={`${fieldId}-description`}
          {...register('description')}
          rows={2}
          className={TEXTAREA_CONTROL}
          placeholder={t('geofences.descriptionPlaceholder')}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor={`${fieldId}-type`} className="block mb-1">
            {t('common.type')}
          </Label>
          <select id={`${fieldId}-type`} {...register('type')} className={SELECT_CONTROL}>
            <option value="CIRCLE">{t('geofences.circle')}</option>
            <option value="POLYGON">{t('geofences.polygon')}</option>
          </select>
        </div>
        <div>
          <Label htmlFor={`${fieldId}-category`} className="block mb-1">
            {t('common.category')}
          </Label>
          <select id={`${fieldId}-category`} {...register('category')} className={SELECT_CONTROL}>
            {Object.values(GeofenceCategory).map((value) => (
              <option key={value} value={value}>
                {t(`geofences.categories.${value}` as 'geofences.categories.DEPOT')}
              </option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
}
