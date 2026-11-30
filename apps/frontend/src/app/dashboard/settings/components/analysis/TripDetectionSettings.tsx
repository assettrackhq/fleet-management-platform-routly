import { Route } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TripDetectionForm } from '@/components/trip-detection/TripDetectionForm';
import { Card } from '@/components/ui';

/**
 * What counts as a trip, for the whole fleet.
 *
 * First among the settings because everything else is derived from it:
 * distance, fuel per 100 km and every report inherit whatever these decide.
 * The product shipped with a 5 km/h stop threshold once, and 59% of recorded
 * trips came out shorter than the minimum distance because a lorry crawling in
 * traffic counted as parked. A group or a unit can change any of these in its
 * own properties (#115); the same form edits every rung.
 */
export function TripDetectionSettings({ canEdit }: { canEdit: boolean }) {
  const { t } = useTranslation();
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="border-b border-border px-6 py-4">
        <div className="flex items-center gap-2">
          <Route className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-base font-semibold text-foreground">
            {t('analysisSettings.trip.title')}
          </h3>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {t('analysisSettings.trip.description')}
        </p>
      </div>
      <div className="px-6 py-4">
        <TripDetectionForm target={{ scope: 'ORGANIZATION' }} canEdit={canEdit} />
      </div>
    </Card>
  );
}
