import { LayoutList, Rows3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import type { TripLayout } from '../types';

/**
 * Flat sortable table or day-grouped logbook. The table is the default: it
 * sorts, chooses columns and opens the panel, while the day view keeps the
 * way a logbook is read when nobody is looking anything up.
 */
export function TripLayoutToggle({
  layout,
  onChange,
}: {
  layout: TripLayout;
  onChange: (next: TripLayout) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-1">
      <Button
        variant={layout === 'table' ? 'secondary' : 'ghost'}
        size="sm"
        onClick={() => onChange('table')}
        aria-pressed={layout === 'table'}
      >
        <Rows3 className="h-4 w-4" />
        {t('trips.flatList')}
      </Button>
      <Button
        variant={layout === 'days' ? 'secondary' : 'ghost'}
        size="sm"
        onClick={() => onChange('days')}
        aria-pressed={layout === 'days'}
      >
        <LayoutList className="h-4 w-4" />
        {t('trips.groupByDay')}
      </Button>
    </div>
  );
}
