import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputProps } from 'react-native';
import { Card } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import type { LogWorkValues } from '@/lib/maintenanceForm';
import { Pressable, Text, TextInput, View } from '@/tw';

/**
 * The log-work form's fields, as typed. Nothing here parses: the screen hands
 * the raw values to `buildRecordBody`, which says what is wrong with them.
 */

const FIELD =
  'min-h-[48px] rounded-card border border-surface-300 bg-white px-4 py-3 text-body text-surface-900 ' +
  'dark:border-surface-700 dark:bg-surface-850 dark:text-surface-100';

export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <Text className="mb-1.5 text-footnote font-semibold text-surface-500 dark:text-surface-400">
      {children}
    </Text>
  );
}

interface LogWorkFieldsProps {
  values: LogWorkValues;
  onChange: (field: keyof LogWorkValues) => (text: string) => void;
  planLabel: string;
  onOpenPlans: () => void;
  odometerPlaceholder: string;
  hoursPlaceholder: string;
}

export function LogWorkFields({
  values,
  onChange,
  planLabel,
  onOpenPlans,
  odometerPlaceholder,
  hoursPlaceholder,
}: LogWorkFieldsProps) {
  const { t } = useTranslation();
  const palette = usePalette();

  const input = (field: keyof LogWorkValues, extra: TextInputProps) => (
    <TextInput
      className={FIELD}
      value={values[field]}
      onChangeText={onChange(field)}
      placeholderTextColor={palette.textFaint}
      {...extra}
    />
  );

  return (
    <Card className="mb-4">
      <FieldLabel>{t('maintenance.form.whatWasDone')}</FieldLabel>
      <View className="mb-4">
        {input('name', {
          placeholder: t('maintenance.form.whatPlaceholder'),
          autoCapitalize: 'sentences',
        })}
      </View>

      <FieldLabel>{t('maintenance.form.plan')}</FieldLabel>
      <Pressable
        className={`${FIELD} mb-4 flex-row items-center justify-between`}
        onPress={onOpenPlans}
        accessibilityRole="button"
      >
        <Text className="text-body text-surface-900 dark:text-surface-100">{planLabel}</Text>
        <Text className="text-subhead text-surface-500 dark:text-surface-400">›</Text>
      </Pressable>

      <FieldLabel>{t('maintenance.form.date')}</FieldLabel>
      <View className="mb-4">
        {input('date', {
          placeholder: t('maintenance.form.datePlaceholder'),
          autoCapitalize: 'none',
          keyboardType: 'numbers-and-punctuation',
        })}
      </View>

      <View className="mb-4 flex-row gap-3">
        <View className="flex-1">
          <FieldLabel>{t('maintenance.form.odometer')}</FieldLabel>
          {input('odometer', { placeholder: odometerPlaceholder, keyboardType: 'decimal-pad' })}
        </View>
        <View className="flex-1">
          <FieldLabel>{t('maintenance.form.engineHours')}</FieldLabel>
          {input('hours', { placeholder: hoursPlaceholder, keyboardType: 'decimal-pad' })}
        </View>
      </View>

      <View className="mb-4 flex-row gap-3">
        <View className="flex-1">
          <FieldLabel>{t('maintenance.form.cost')}</FieldLabel>
          {input('cost', { placeholder: '0.00', keyboardType: 'decimal-pad' })}
        </View>
        <View className="w-24">
          <FieldLabel>{t('maintenance.form.currency')}</FieldLabel>
          {input('currency', { placeholder: 'USD', autoCapitalize: 'characters', maxLength: 3 })}
        </View>
      </View>

      <FieldLabel>{t('maintenance.form.vendor')}</FieldLabel>
      <View className="mb-4">
        {input('vendor', {
          placeholder: t('maintenance.form.vendorPlaceholder'),
          autoCapitalize: 'sentences',
        })}
      </View>

      <FieldLabel>{t('maintenance.form.notes')}</FieldLabel>
      <View className="mb-1">
        {input('notes', {
          placeholder: t('maintenance.form.notesPlaceholder'),
          autoCapitalize: 'sentences',
          multiline: true,
          textAlignVertical: 'top',
          className: `${FIELD} min-h-[88px]`,
        })}
      </View>
    </Card>
  );
}
