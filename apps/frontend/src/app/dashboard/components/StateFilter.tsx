import { useTranslation } from 'react-i18next';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import type { StateCatalogEntry } from '@/lib/liveStates';
import { stateTextClass } from '@/lib/stateAppearance';
import { cn } from '@/lib/utils';
import { stateOptions } from './stateOptions';

interface StateFilterProps {
  /** The active-state slugs filtering the list; empty for every state. */
  value: string[];
  onChange: (next: string[]) => void;
  /** The organization's states, from the live snapshot. */
  states: StateCatalogEntry[];
  /** What the trigger reads with nothing ticked. */
  allLabel: string;
  className?: string;
}

/**
 * Pick any of the configured states; a unit holding one of them is listed.
 * Each option wears its legend colour, so the filter and the map read alike.
 */
export function StateFilter({ value, onChange, states, allLabel, className }: StateFilterProps) {
  const { t } = useTranslation();
  const options = stateOptions(states, value).map((option) => ({
    value: option.value,
    label: option.label,
    icon: (
      <span
        aria-hidden
        className={cn(
          'inline-block size-2.5 shrink-0 rounded-full bg-current',
          stateTextClass(option.color)
        )}
      />
    ),
  }));
  return (
    <MultiSelectCombobox
      options={options}
      value={value}
      onChange={onChange}
      placeholder={allLabel}
      allSelectedLabel={allLabel}
      ariaLabel={t('fleet.stateFilter')}
      showSelectAll={false}
      maxDisplayItems={1}
      className={className}
    />
  );
}
