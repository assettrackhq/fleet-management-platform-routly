import type { ParseKeys } from 'i18next';
import { type ReactNode, useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Input, Label, SELECT_CONTROL, TEXTAREA_CONTROL } from '@/components/ui';
import { numberOrNull, type VehicleFormData } from '@/components/vehicles/validation';
import { cn } from '@/lib/utils';

type Name = keyof VehicleFormData;

interface FieldProps {
  name: Name;
  label: string;
  required?: boolean;
  /** Spans both columns of the section grid. */
  wide?: boolean;
  children: (id: string) => ReactNode;
}

/** A label, its control and the inline validation message under it. */
export function Field({ name, label, required, wide, children }: FieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const error = useFormContext<VehicleFormData>().formState.errors[name];
  return (
    <div className={cn('min-w-0', wide && '@lg:col-span-2')}>
      <Label htmlFor={id} className="mb-1 block text-xs text-muted-foreground">
        {label}
        {required && <span className="text-error"> *</span>}
      </Label>
      {children(id)}
      {error?.message && (
        <p className="mt-1 text-xs text-error" role="alert">
          {t(error.message as ParseKeys)}
        </p>
      )}
    </div>
  );
}

type InputKind = 'text' | 'number' | 'date';

interface InputFieldProps extends Omit<FieldProps, 'children'> {
  type?: InputKind;
  mono?: boolean;
  placeholder?: string;
}

export function InputField({ type = 'text', mono, placeholder, ...field }: InputFieldProps) {
  const { register } = useFormContext<VehicleFormData>();
  const options = type === 'number' ? { setValueAs: numberOrNull } : {};
  return (
    <Field {...field}>
      {(id) => (
        <Input
          id={id}
          type={type}
          step={type === 'number' ? 'any' : undefined}
          className={cn('min-h-11 w-full', mono && 'font-mono')}
          placeholder={placeholder}
          {...register(field.name, options)}
        />
      )}
    </Field>
  );
}

interface SelectFieldProps extends Omit<FieldProps, 'children'> {
  options: { value: string; label: string }[];
  /** The empty option's label; absent means a value is required. */
  emptyLabel?: string;
}

export function SelectField({ options, emptyLabel, ...field }: SelectFieldProps) {
  const { register } = useFormContext<VehicleFormData>();
  return (
    <Field {...field}>
      {(id) => (
        <select id={id} className={`${SELECT_CONTROL} min-h-11`} {...register(field.name)}>
          {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function TextareaField(field: Omit<FieldProps, 'children'>) {
  const { register } = useFormContext<VehicleFormData>();
  return (
    <Field {...field} wide>
      {(id) => <textarea id={id} rows={3} className={TEXTAREA_CONTROL} {...register(field.name)} />}
    </Field>
  );
}

/** A read-only value laid out like a field, for what the section shows but does not edit. */
export function ReadOnlyField({
  label,
  value,
  wide,
}: {
  label: string;
  value: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={cn('min-w-0', wide && '@lg:col-span-2')}>
      <p className="mb-1 text-xs text-muted-foreground">{label}</p>
      <p className="min-h-9 break-words py-2 text-sm text-foreground">{value ?? '—'}</p>
    </div>
  );
}
