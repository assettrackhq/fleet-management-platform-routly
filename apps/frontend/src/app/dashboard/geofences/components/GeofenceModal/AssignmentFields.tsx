import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox, Label, SELECT_CONTROL } from '@/components/ui';
import { useGeofenceGroups } from '@/hooks/useGeofences';
import type { GeofenceFormInput } from './types';

export function AssignmentFields() {
  const { t } = useTranslation();
  const fieldId = useId();
  const { register } = useFormContext<GeofenceFormInput>();
  const { data: groupsData } = useGeofenceGroups();
  const groups = groupsData?.data ?? [];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <Label htmlFor={`${fieldId}-group`} className="block mb-1">
          {t('common.group')}
        </Label>
        <select id={`${fieldId}-group`} {...register('groupId')} className={SELECT_CONTROL}>
          <option value="">{t('geofences.noGroup')}</option>
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center pt-6">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox {...register('applyToAll')} />
          {t('geofences.applyToAll')}
        </label>
      </div>
    </div>
  );
}
