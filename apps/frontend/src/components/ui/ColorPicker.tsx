import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Input, Label } from '@/components/ui';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import { cn } from '@/lib/utils';

interface ColorPickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  presets?: string[];
  className?: string;
}

const DEFAULT_PRESETS = [
  '#3B82F6', // Blue
  '#10B981', // Green
  '#F59E0B', // Amber
  '#EF4444', // Red
  '#8B5CF6', // Purple
  '#6B7280', // Gray
];

export function ColorPicker({
  value,
  onChange,
  label,
  presets = DEFAULT_PRESETS,
  className,
}: ColorPickerProps) {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState(value);

  useResetOnChange([value], () => setInputValue(value));

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    if (/^#[0-9A-Fa-f]{6}$/.test(newValue)) {
      onChange(newValue);
    }
  };

  const handleBlur = () => {
    if (!/^#[0-9A-Fa-f]{6}$/.test(inputValue)) {
      setInputValue(value);
    }
  };

  return (
    <div className={cn('space-y-2', className)}>
      {label && <Label>{label}</Label>}
      <div className="flex flex-wrap items-center gap-3">
        <div
          className="w-10 h-10 rounded-md border border-border shadow-xs"
          style={{ backgroundColor: value }}
        />
        <Input
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onBlur={handleBlur}
          placeholder="#000000"
          className="w-28 font-mono uppercase"
        />
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-10 h-10 cursor-pointer rounded-md border-0 bg-transparent pointer-coarse:size-11"
        />
      </div>
      <div className="flex flex-wrap gap-2 mt-2">
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onChange(preset)}
            className={cn(
              'w-6 h-6 rounded-full border-2 transition-transform hover:scale-110',
              value === preset ? 'border-foreground' : 'border-transparent'
            )}
            style={{ backgroundColor: preset }}
            title={preset}
            // The swatch has no text of its own; the hex alone is read out as
            // letters. CategoryForm's swatches carried this label before.
            aria-label={t('admin.selectColor', { color: preset })}
            aria-pressed={value === preset}
          />
        ))}
      </div>
    </div>
  );
}
