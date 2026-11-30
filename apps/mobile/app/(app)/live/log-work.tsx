import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LogWorkFields, LogWorkPhotos } from '@/components/maintenance';
import { ActionSheet, Button, ScreenHeader } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { type SaveOutcome, useLogWork, useVehicleAccumulators, useVehiclePlans } from '@/hooks';
import {
  buildRecordBody,
  dateInputFrom,
  type LogWorkValues,
  UNPLANNED,
} from '@/lib/maintenanceForm';
import { KeyboardAvoidingView, SafeArea, ScrollView, Text } from '@/tw';

/**
 * Logging work from the field, for anyone with access to the vehicle.
 *
 * The form is deliberately short — date, plan (or unplanned), counters, cost,
 * note. Line items stay on desktop. The counters arrive
 * prefilled from the vehicle's accumulators; what the reader types wins, the
 * server takes an omitted reading from the vehicle itself.
 *
 * Photos wait in a queue until the record exists, then go up one by one; see
 * `useLogWork` for why a failed photo never logs the work twice.
 */

export default function LogWorkScreen() {
  const content = usePageContent();
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    vehicleId?: string;
    recordId?: string;
    name?: string;
    notes?: string;
    cost?: string;
    currency?: string;
    vendor?: string;
    performedAt?: string;
    planId?: string;
    odometerKm?: string;
    engineHours?: string;
  }>();
  const vehicleId = params.vehicleId ?? '';

  const { data: plansData } = useVehiclePlans({ vehicleId }, !!vehicleId);
  const { data: accumulators } = useVehicleAccumulators(vehicleId, !params.recordId);
  const work = useLogWork(vehicleId, params.recordId || undefined);

  const [values, setValues] = useState<LogWorkValues>(() => ({
    name: params.name ?? '',
    planId: params.planId || UNPLANNED,
    date: dateInputFrom(params.performedAt),
    odometer: params.odometerKm ?? '',
    hours: params.engineHours ?? '',
    cost: params.cost ?? '',
    currency: params.currency ?? '',
    vendor: params.vendor ?? '',
    notes: params.notes ?? '',
  }));
  const [planOpen, setPlanOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plans = useMemo(() => plansData?.data ?? [], [plansData]);
  const planOptions = useMemo(
    () => [
      { value: UNPLANNED, label: t('maintenance.unplanned') },
      ...plans.map((plan) => ({ value: plan.id, label: plan.name })),
    ],
    [plans, t]
  );
  const chosenPlan = plans.find((plan) => plan.id === values.planId);

  const onChange = (field: keyof LogWorkValues) => (text: string) =>
    setValues((current) => ({ ...current, [field]: text }));

  const report = (outcome: SaveOutcome) => {
    if (outcome === 'failed') setError(t('maintenance.form.failed'));
    if (outcome === 'photosFailed') setError(t('maintenance.form.photosFailed'));
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setError(t('maintenance.form.photoPermission'));
      return;
    }
    // note: compressed but never resized, so a 12 MP shot uploads at 12 MP.
    // Resizing to a ~2000 px edge needs expo-image-manipulator, not a dependency yet.
    const shot = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (shot.canceled || shot.assets.length === 0) return;
    setError(null);
    report(await work.addPhoto(shot.assets[0].uri));
  };

  const handleSave = async () => {
    const built = buildRecordBody(values, params.performedAt);
    if (!built.ok) {
      const numberLabels = {
        odometer: t('maintenance.form.odometer'),
        hours: t('maintenance.form.engineHours'),
        cost: t('maintenance.form.cost'),
      };
      setError(
        built.error === 'invalidNumber'
          ? t('maintenance.form.invalidNumber', { field: numberLabels[built.field] })
          : t(`maintenance.form.${built.error}`)
      );
      return;
    }
    if (!vehicleId) {
      setError(t('maintenance.form.failed'));
      return;
    }
    setError(null);
    const outcome = await work.save(built.body);
    if (outcome === 'saved') router.back();
    else report(outcome);
  };

  const accumulated = (value: number | undefined) =>
    value === undefined ? '' : String(Math.round(value));

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader title={t('maintenance.logWork')} onBack={() => router.back()} />
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <ScrollView className="flex-1" contentContainerStyle={content}>
          <LogWorkFields
            values={values}
            onChange={onChange}
            planLabel={chosenPlan ? chosenPlan.name : t('maintenance.unplanned')}
            onOpenPlans={() => setPlanOpen(true)}
            odometerPlaceholder={params.odometerKm || accumulated(accumulators?.odometerKm)}
            hoursPlaceholder={params.engineHours || accumulated(accumulators?.engineHours)}
          />
          <LogWorkPhotos
            queue={work.queue}
            onAdd={takePhoto}
            onRemove={work.removePhoto}
            disabled={work.isSaving}
          />

          {!!error && (
            <Text className="mb-3 text-footnote text-danger-600 dark:text-danger-400">{error}</Text>
          )}

          <Button
            variant="primary"
            onPress={handleSave}
            loading={work.isSaving}
            disabled={work.isSaving}
          >
            {work.isSaving ? t('maintenance.form.saving') : t('maintenance.form.save')}
          </Button>
        </ScrollView>
      </KeyboardAvoidingView>

      <ActionSheet
        isOpen={planOpen}
        title={t('maintenance.form.plan')}
        options={planOptions}
        selected={values.planId}
        onSelect={(value) => {
          onChange('planId')(value);
          setPlanOpen(false);
        }}
        onClose={() => setPlanOpen(false)}
      />
    </SafeArea>
  );
}
