import { useFormContext, useWatch } from 'react-hook-form';
import type { EventTypeFormData } from '../../types';

/** The form's `triggerConfig`, read as one trigger's shape, and a setter for one of its keys. */
export function useTriggerConfig<T extends object>() {
  const { control, setValue } = useFormContext<EventTypeFormData>();
  const config = useWatch({ control, name: 'triggerConfig' }) as Partial<T>;
  const updateConfig = (key: keyof T & string, value: unknown) =>
    setValue('triggerConfig', { ...config, [key]: value }, { shouldDirty: true });
  return { config, updateConfig };
}

/** An empty number input clears the key instead of storing NaN. */
export const optionalNumber = (text: string, integer = false) =>
  text ? (integer ? parseInt(text, 10) : parseFloat(text)) : undefined;
