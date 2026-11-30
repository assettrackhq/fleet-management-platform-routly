import { Checkbox } from '@/components/ui';
import type { TripType } from '@/lib/api';
import { TripTypeSelect } from './TripTypeSelect';

/**
 * The cells a row click must not swallow: checking a trip, flipping its
 * type, or following its links are their own gestures. Handlers sit on the
 * controls themselves — a wrapper span with an onClick is not keyboardable
 * and the linter refuses it.
 */
export function SelectHeader({
  checked,
  partial,
  onChange,
  label,
}: {
  checked: boolean;
  partial: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <Checkbox
      touchTarget
      checked={checked}
      indeterminate={partial}
      onChange={onChange}
      onClick={(event) => event.stopPropagation()}
      aria-label={label}
    />
  );
}

export function SelectCell({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <Checkbox
      touchTarget
      checked={checked}
      onChange={onChange}
      onClick={(event) => event.stopPropagation()}
      aria-label={label}
    />
  );
}

export function TypeCell({
  value,
  onChange,
}: {
  value: TripType;
  onChange: (type: TripType) => void;
}) {
  return <TripTypeSelect value={value} onChange={onChange} stopPropagation />;
}
