import { Checkbox } from '@/components/ui';

/**
 * The tick-box in the header and in every row: the shared `Checkbox`, with the
 * header's partial state and the row's name for a screen reader.
 */

interface RowCheckboxProps {
  checked: boolean;
  /** Some but not all of the rows below are ticked. */
  isPartial?: boolean;
  label: string;
  onChange: () => void;
  className?: string;
}

export function RowCheckbox({ checked, isPartial, label, onChange, className }: RowCheckboxProps) {
  return (
    <Checkbox
      touchTarget
      checked={checked}
      indeterminate={Boolean(isPartial) && !checked}
      onChange={onChange}
      aria-label={label}
      className={className}
    />
  );
}
