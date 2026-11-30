import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Label, SELECT_CONTROL } from '@/components/ui';
import { COMPARISON_OPERATORS } from '../../types';

interface TriggerFieldProps {
  /** The control's id. Omit it for a control that names itself with `aria-label`. */
  id?: string;
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}

export function TriggerField({ id, label, required, hint, children }: TriggerFieldProps) {
  return (
    <div>
      <Label htmlFor={id} className={id ? 'block mb-1' : 'block mb-2'}>
        {label}
        {required && <span className="text-error"> *</span>}
      </Label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

interface OperatorSelectProps {
  id?: string;
  'aria-label'?: string;
  value: string;
  onChange: (operator: string) => void;
}

export function OperatorSelect({ value, onChange, ...rest }: OperatorSelectProps) {
  const { t } = useTranslation();
  return (
    <select
      {...rest}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={SELECT_CONTROL}
    >
      {COMPARISON_OPERATORS.map((op) => (
        <option key={op.value} value={op.value}>
          {t(op.labelKey)}
        </option>
      ))}
    </select>
  );
}

interface TriggerPreviewProps {
  label: string;
  children: ReactNode;
}

/** The condition the trigger will test, spelled out as it is being edited. */
export function TriggerPreview({ label, children }: TriggerPreviewProps) {
  return (
    <div className="p-3 bg-background rounded-md border border-border">
      <p className="text-sm text-muted-foreground">
        {label} <code className="text-foreground">{children}</code>
      </p>
    </div>
  );
}
