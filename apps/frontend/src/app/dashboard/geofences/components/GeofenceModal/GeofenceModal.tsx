import { zodResolver } from '@hookform/resolvers/zod';
import type { GeoJSONPolygon } from '@routly/shared';
import { ModalFooter, ModalShell } from '@routly/ui';
import { X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import type { GeofenceInput } from '@/lib/api/geofences';
import { GeofenceEditorOverlay, type GeofenceGeometry } from '../GeofenceEditor';
import { createPolygonFeature } from '../GeofenceEditor/utils/geometry';
import { AlertSettingsFields } from './AlertSettingsFields';
import { AssignmentFields } from './AssignmentFields';
import { BasicInfoFields } from './BasicInfoFields';
import { formToInitialGeometry, geofenceToFormValues } from './formMapping';
import { GeometryFields } from './GeometryFields';
import {
  DEFAULT_FORM_VALUES,
  type GeofenceFormData,
  type GeofenceFormInput,
  type GeofenceModalProps,
  geofenceFormSchema,
} from './types';

export function GeofenceModal({
  isOpen,
  onClose,
  geofence,
  onSubmit,
  isLoading,
}: GeofenceModalProps) {
  const { t } = useTranslation();
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const titleId = useId();

  const form = useForm<GeofenceFormInput, unknown, GeofenceFormData>({
    resolver: zodResolver(geofenceFormSchema),
    defaultValues: DEFAULT_FORM_VALUES,
  });
  const { control, handleSubmit, reset, setValue } = form;
  const { isDirty } = form.formState;

  const selectedType = useWatch({ control, name: 'type' });
  const centerLat = useWatch({ control, name: 'centerLat' });
  const centerLon = useWatch({ control, name: 'centerLon' });
  const radius = useWatch({ control, name: 'radius' });
  const geometry = useWatch({ control, name: 'geometry' });

  // biome-ignore lint/correctness/useExhaustiveDependencies: reopening the modal discards an abandoned edit.
  useEffect(() => {
    if (geofence) {
      reset(geofenceToFormValues(geofence));
    } else {
      reset(DEFAULT_FORM_VALUES);
    }
  }, [geofence, reset, isOpen]);

  const handleFormSubmit = async (data: GeofenceFormData) => {
    await onSubmit({
      ...data,
      speedLimit: data.speedLimit || null,
      alertMinDwell: data.alertMinDwell || null,
      alertMaxDwell: data.alertMaxDwell || null,
      groupId: data.groupId || null,
    } as GeofenceInput);
  };

  const handleGeometrySave = (newGeometry: GeofenceGeometry) => {
    setValue('type', newGeometry.type);
    if (newGeometry.type === 'CIRCLE') {
      setValue('centerLat', newGeometry.center[1]);
      setValue('centerLon', newGeometry.center[0]);
      setValue('radius', newGeometry.radius);
      setValue('geometry', null);
    } else {
      // POLYGON: convert the editor's flat [lng,lat] ring into a GeoJSON Polygon
      // (closed ring, array-of-rings) matching the backend GeoJSONPolygonSchema.
      // Closed by construction in `createPolygonFeature`, so the cast names a
      // guarantee rather than hiding a gap; everything else still validates.
      const feature = createPolygonFeature(newGeometry.coordinates);
      setValue('geometry', feature ? (feature.geometry as unknown as GeoJSONPolygon) : null);
      setValue('centerLat', null);
      setValue('centerLon', null);
      setValue('radius', null);
    }
    setIsEditorOpen(false);
  };

  const hasGeometry =
    selectedType === 'CIRCLE'
      ? centerLat != null && centerLon != null && radius != null
      : geometry != null;

  if (!isOpen) return null;

  return (
    <>
      {/* Held while the full-screen editor is open: it sits over this dialog
          and has no Escape of its own, so the shell's would close the form
          underneath it, and it needs focus the shell would pull back. Held
          while a save is in flight too, so the form cannot vanish mid-save. */}
      <ModalShell
        onClose={onClose}
        isBusy={isEditorOpen || isLoading}
        dirty={isDirty}
        trapFocus={!isEditorOpen}
        labelledBy={titleId}
        className="md:max-w-2xl max-h-[90dvh] overflow-y-auto"
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 id={titleId} className="text-lg font-semibold">
            {geofence ? t('geofences.edit') : t('geofences.create')}
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label={t('common.closeModal')}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* The field groups read the form from context rather than each
              being handed `register` and `errors`. */}
        <FormProvider {...form}>
          <form onSubmit={handleSubmit(handleFormSubmit)} className="p-4 space-y-4">
            <BasicInfoFields />

            <div className="p-3 bg-secondary/30 rounded-md space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{t('geofences.geometry')}</p>
                <Button size="sm" type="button" onClick={() => setIsEditorOpen(true)}>
                  {hasGeometry ? t('geofences.editOnMap') : t('geofences.drawOnMap')}
                </Button>
              </div>

              <GeometryFields />
            </div>

            <AlertSettingsFields />
            <AssignmentFields />

            <ModalFooter className="sticky bottom-0 z-10 -mx-4 -mb-4 gap-3 border-t border-border bg-card px-4 py-3">
              <Button variant="outline" type="button" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading
                  ? t('common.saving')
                  : geofence
                    ? t('common.saveChanges')
                    : t('common.create')}
              </Button>
            </ModalFooter>
          </form>
        </FormProvider>
      </ModalShell>

      <GeofenceEditorOverlay
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        initialType={selectedType}
        initialGeometry={formToInitialGeometry(
          selectedType,
          centerLat,
          centerLon,
          radius,
          geometry
        )}
        onSave={handleGeometrySave}
      />
    </>
  );
}
