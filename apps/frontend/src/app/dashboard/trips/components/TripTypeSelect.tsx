import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { SELECT_CONTROL } from '@/components/ui';
import type { TripType } from '@/lib/api';
import { cn } from '@/lib/utils';
import { TRIP_TYPE_COLORS, TRIP_TYPE_LABELS } from '../types';

interface TripTypeSelectProps {
  value: TripType;
  onChange: (type: TripType) => void;
  disabled?: boolean;
  /** Inside a clickable row: the select is its own gesture, not the row's. */
  stopPropagation?: boolean;
}

export function TripTypeSelect({
  value,
  onChange,
  disabled,
  stopPropagation,
}: TripTypeSelectProps) {
  const { t } = useTranslation();

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as TripType)}
      onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}
      disabled={disabled}
      className={cn(
        SELECT_CONTROL,
        'w-auto cursor-pointer px-2 text-xs font-medium',
        TRIP_TYPE_COLORS[value]
      )}
    >
      {(Object.entries(TRIP_TYPE_LABELS) as [TripType, ParseKeys][]).map(([type, key]) => (
        <option key={type} value={type}>
          {t(key)}
        </option>
      ))}
    </select>
  );
}
