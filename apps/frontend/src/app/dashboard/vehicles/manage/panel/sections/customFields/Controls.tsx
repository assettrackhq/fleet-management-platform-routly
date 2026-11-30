import type { CustomFieldDefinition } from '@routly/shared';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Input, Label, SELECT_CONTROL } from '@/components/ui';
import type { VehicleFormData } from '@/components/vehicles/validation';

interface ControlsProps {
  definitions: CustomFieldDefinition[];
}

/** Uses the same native Input/select primitives as the device property fields. */
export function CustomFieldControls({ definitions }: ControlsProps) {
  return definitions.map((definition) => <Control key={definition.key} definition={definition} />);
}

interface ControlProps {
  definition: CustomFieldDefinition;
}
function Control({ definition: def }: ControlProps) {
  const id = useId();
  const { t } = useTranslation();
  const { register, getFieldState, formState } = useFormContext<VehicleFormData>();
  const name = `customFields.${def.key}` as const;
  const error = getFieldState(name, formState).error?.message;
  const input = register(name, {
    setValueAs: (value: unknown) =>
      value === '' ? null : def.type === 'NUMBER' ? Number(value) : value,
  });
  return (
    <div className="min-w-0">
      <Label htmlFor={id}>
        {def.label}
        {def.required && <span className="text-error"> *</span>}
      </Label>
      {def.type === 'SELECT' ? (
        <select
          id={id}
          className={`${SELECT_CONTROL} min-h-11`}
          required={def.required}
          aria-invalid={Boolean(error)}
          {...input}
        >
          <option value="">{t('unitProps.fields.notSet')}</option>
          {def.options?.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      ) : (
        <Input
          id={id}
          className="min-h-11"
          type={def.type === 'DATE' ? 'date' : def.type === 'NUMBER' ? 'number' : 'text'}
          step={def.type === 'NUMBER' ? 'any' : undefined}
          maxLength={def.type === 'TEXT' ? 500 : undefined}
          required={def.required}
          aria-invalid={Boolean(error)}
          {...input}
        />
      )}
      {error && (
        <p role="alert" className="text-xs text-error">
          {t(error, { defaultValue: error })}
        </p>
      )}
    </div>
  );
}
