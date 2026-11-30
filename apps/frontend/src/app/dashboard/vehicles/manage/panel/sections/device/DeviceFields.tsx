import type { ParseKeys } from 'i18next';
import { X } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { Controller, type FieldPath, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, Input, Label, SELECT_CONTROL, Switch } from '@/components/ui';
import type { DevicePropertyDef } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { DeviceFormValues } from './formValues';

type Name = FieldPath<DeviceFormValues>;

interface SlotProps {
  name: Name;
  label: string;
  required?: boolean;
  help?: string | null;
  warning?: string;
  children: (id: string, describedBy?: string) => ReactNode;
}

/** A label, its control, and the error the server or the form gave it. */
function Slot({ name, label, required, help, warning, children }: SlotProps) {
  const { t } = useTranslation();
  const id = useId();
  const { getFieldState, formState } = useFormContext<DeviceFormValues>();
  const said = getFieldState(name, formState).error?.message;
  const message = typeof said === 'string' ? said : undefined;
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="mb-1 block text-xs text-muted-foreground">
        {label}
        {required && <span className="text-error"> *</span>}
      </Label>
      {children(id, warning ? `${id}-warning` : undefined)}
      {help && !message && <p className="mt-1 text-xs text-muted-foreground">{help}</p>}
      {warning && (
        <p id={`${id}-warning`} className="mt-1 text-xs text-warning" aria-live="polite">
          {warning}
        </p>
      )}
      {message && (
        <p className="mt-1 text-xs text-error" role="alert">
          {message.startsWith('validation.') ? t(message as ParseKeys) : message}
        </p>
      )}
    </div>
  );
}

interface TextSlotProps {
  name: Name;
  label: string;
  type?: 'text' | 'date';
  mono?: boolean;
  placeholder?: string;
  warning?: string;
}

export function TextSlot({
  name,
  label,
  type = 'text',
  mono,
  placeholder,
  warning,
}: TextSlotProps) {
  const { register } = useFormContext<DeviceFormValues>();
  return (
    <Slot name={name} label={label} warning={warning}>
      {(id, describedBy) => (
        <Input
          id={id}
          aria-describedby={describedBy}
          type={type}
          placeholder={placeholder}
          className={cn('w-full', mono && 'font-mono')}
          {...register(name)}
        />
      )}
    </Slot>
  );
}

/** One property of the device's type, drawn from its definition. */
export function PropertyField({ def }: { def: DevicePropertyDef }) {
  const { t } = useTranslation();
  const { register, control } = useFormContext<DeviceFormValues>();
  const name = `properties.${def.key}` as const;
  const label = def.unit ? `${def.label} (${def.unit})` : def.label;

  return (
    <Slot name={name} label={label} required={def.required} help={def.help}>
      {(id) =>
        def.type === 'boolean' ? (
          <Controller
            control={control}
            name={name}
            render={({ field }) => (
              <div className="flex min-h-9 items-center">
                <Switch id={id} checked={field.value === true} onCheckedChange={field.onChange} />
              </div>
            )}
          />
        ) : def.type === 'enum' ? (
          <select id={id} className={SELECT_CONTROL} {...register(name)}>
            <option value="">{t('unitProps.fields.notSet')}</option>
            {def.options?.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        ) : (
          <Input
            id={id}
            inputMode={def.type === 'number' ? 'decimal' : undefined}
            className="w-full"
            {...register(name)}
          />
        )
      }
    </Slot>
  );
}

interface SecretFieldProps {
  secretKey: string;
  label: string;
  isSet: boolean;
  onRemove: () => void;
}

/** A secret is written, never read: the field says whether one is set and takes a new one. */
export function SecretField({ secretKey, label, isSet, onRemove }: SecretFieldProps) {
  const { t } = useTranslation();
  const { register } = useFormContext<DeviceFormValues>();
  return (
    <Slot name={`secrets.${secretKey}`} label={label}>
      {(id) => (
        <div className="flex gap-1">
          <Input
            id={id}
            type="password"
            autoComplete="new-password"
            placeholder={
              isSet ? t('unitProps.device.secretSet') : t('unitProps.device.secretNotSet')
            }
            className="w-full font-mono"
            {...register(`secrets.${secretKey}`)}
          />
          {isSet && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 shrink-0"
              onClick={onRemove}
              aria-label={t('unitProps.device.removeSecret', { label })}
            >
              <X className="size-4" />
            </Button>
          )}
        </div>
      )}
    </Slot>
  );
}
