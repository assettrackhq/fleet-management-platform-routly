import type { JournalRow } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { JournalTypes } from './useJournalTypes';

interface JournalTypeChipProps {
  row: JournalRow;
  types: JournalTypes;
}

/** The type in Event setup's colour and icon; an alert by its own title. */
export function JournalTypeChip({ row, types }: JournalTypeChipProps) {
  const { label, badgeClass, Icon } = types.display(row.type);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs',
        badgeClass
      )}
    >
      {Icon && <Icon className="size-3.5" aria-hidden="true" />}
      {row.source === 'alert' && row.title ? row.title : label}
    </span>
  );
}
