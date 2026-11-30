import { useState } from 'react';
import { INITIAL_VIEW, JournalTable, type JournalViewState } from '@/app/dashboard/events/journal';

interface EventsTabProps {
  vehicleId: string;
  range: { from: string; to: string };
}

/**
 * "Events": the fleet journal fixed to one vehicle and the page's period —
 * the same table, filters and panel as the Events section, so the two never
 * disagree about what happened.
 */
export function EventsTab({ vehicleId, range }: EventsTabProps) {
  const [state, setState] = useState<JournalViewState>(INITIAL_VIEW);
  return (
    <JournalTable
      scope={{ vehicleId, from: range.from, to: range.to }}
      state={state}
      onStateChange={setState}
      hiddenFilters={['vehicle', 'group', 'period']}
    />
  );
}
