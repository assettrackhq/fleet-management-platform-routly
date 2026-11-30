import { Switch } from '@routly/ui';
import { useId } from 'react';
import { Input, Label } from '@/components/ui';

interface InputFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
}

export function InputField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: InputFieldProps) {
  const inputId = useId();
  return (
    <div className="space-y-1">
      <Label htmlFor={inputId}>{label}</Label>
      <Input
        id={inputId}
        className="w-full"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

interface SwitchFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function SwitchField({ label, checked, onChange }: SwitchFieldProps) {
  // See the note in RuleForm: Radix's switch is a button, so the label has to
  // name it explicitly rather than rely on being wrapped around it.
  const switchId = useId();
  return (
    <label htmlFor={switchId} className="flex items-center justify-between">
      <span className="text-sm text-foreground">{label}</span>
      <Switch id={switchId} checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
