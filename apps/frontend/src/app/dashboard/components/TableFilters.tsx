import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchInput } from '@/components/ui';
import type { StateCatalogEntry } from '@/lib/liveStates';
import { GroupFilter } from './GroupFilter';
import { StateFilter } from './StateFilter';

interface TableFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  /** The active-state slugs filtering the list; empty for every state. */
  state: string[];
  onStateChange: (value: string[]) => void;
  /** The organization's states, from the live snapshot. */
  states: StateCatalogEntry[];
  group: string;
  onGroupChange: (value: string) => void;
  /** Table controls that sit at the end of the same row, such as the column picker. */
  actions?: ReactNode;
}

export function TableFilters({
  search,
  onSearchChange,
  state,
  onStateChange,
  states,
  group,
  onGroupChange,
  actions,
}: TableFiltersProps) {
  const { t } = useTranslation();
  return (
    /* One wrapping row, not a column that becomes a row at `sm`. The
       breakpoint asked the window how wide it was, and the window is not what
       supplies the width — the rail takes 240px — so at 800px the controls
       overflowed and wrapped inside their own group while the heading stayed
       beside them, vertically centred against a two-line block. Wrapping the
       outer row instead drops the whole control group onto its own line, which
       is what a toolbar is supposed to do. */
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold text-foreground">{t('common.vehicles')}</h2>

      {/* On a phone: search beside the actions, then the two filters sharing a
          row in equal halves. From `sm` the old single wrapping row. */}
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <SearchInput
          value={search}
          onValueChange={onSearchChange}
          placeholder={t('fleet.searchVehicles')}
          containerClassName="min-w-0 grow basis-40 sm:grow-0 sm:basis-auto"
          className="sm:w-48"
        />

        {/* Group filter — hidden entirely when the fleet has no groups */}
        <GroupFilter
          value={group}
          onChange={onGroupChange}
          isFullWidth
          className="max-sm:order-1 max-sm:grow max-sm:basis-[calc(50%-0.25rem)] sm:w-auto"
        />

        {/* State filter: any of the configured states, not a fixed list */}
        <StateFilter
          value={state}
          onChange={onStateChange}
          states={states}
          allLabel={t('fleet.allStates')}
          className="min-w-0 grow basis-[calc(50%-0.25rem)] max-sm:order-1 sm:w-48 sm:grow-0 sm:basis-auto"
        />

        {actions}
      </div>
    </div>
  );
}
