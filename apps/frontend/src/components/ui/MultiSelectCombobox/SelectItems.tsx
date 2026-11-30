import { CheckboxMark } from '@/components/ui';

interface SelectAllItemProps {
  checked: boolean;
  indeterminate: boolean;
  onToggle: () => void;
  label: string;
}

export function SelectAllItem({ checked, indeterminate, onToggle, label }: SelectAllItemProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={indeterminate ? 'mixed' : checked}
      className="w-full flex items-center gap-3 px-2 py-2 rounded-md text-left hover:bg-secondary
        border-b border-border mb-1"
    >
      <CheckboxMark checked={checked} indeterminate={indeterminate} />
      <span className="text-sm font-medium">{label}</span>
    </button>
  );
}

interface OptionItemProps {
  option: { value: string; label: string; description?: string; icon?: React.ReactNode };
  checked: boolean;
  onToggle: () => void;
}

export function OptionItem({ option, checked, onToggle }: OptionItemProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className="w-full flex items-center gap-3 px-2 py-2 rounded-md text-left hover:bg-secondary"
    >
      <CheckboxMark checked={checked} />
      {option.icon && <span className="shrink-0">{option.icon}</span>}
      <span className="flex-1 min-w-0">
        <span className="block text-sm truncate">{option.label}</span>
        {option.description && (
          <span className="block text-xs text-muted-foreground truncate">{option.description}</span>
        )}
      </span>
    </button>
  );
}
