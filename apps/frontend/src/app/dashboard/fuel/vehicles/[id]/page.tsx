import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { RefreshCw } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, DateRangeField, PageBody, PageHeader, PageShell } from '@/components/ui';
import { useVehicle } from '@/hooks';
import { fuelKeys } from '@/hooks/useFuel';
import { useUrlFilters } from '@/lib/urlState';
import { type FuelBucket, FuelVehicleView } from '../../components/FuelVehicleView';
import { getDefaultRange } from '../../utils';

export default function FuelVehicleDetailPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { id = '' } = useParams({ strict: false });
  const defaults = useMemo(() => ({ ...getDefaultRange(30), bucket: 'day' as FuelBucket }), []);
  const [{ from, to, bucket }, setFilters] = useUrlFilters(defaults);
  const { data: vehicle } = useVehicle(id);
  const isFetching = useIsFetching({ queryKey: fuelKeys.all }) > 0;

  return (
    <PageShell>
      <PageBody>
        <PageHeader
          title={vehicle?.name ?? t('nav.fuel')}
          description={t('fuel.vehicleTitle')}
          backTo="/dashboard/fuel"
          backLabel={t('fuel.backToFuel')}
          actions={
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void queryClient.invalidateQueries({ queryKey: fuelKeys.all })}
              aria-label={t('fuel.refreshVehicle')}
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            </Button>
          }
        />

        <FuelVehicleView
          vehicleId={id}
          range={{ from, to }}
          bucket={bucket}
          onBucketChange={(next) => setFilters({ bucket: next })}
          rangeField={
            <>
              <label className="text-xs text-muted-foreground" htmlFor="vehicle-fuel-range">
                {t('common.dateRange')}
              </label>
              <DateRangeField
                id="vehicle-fuel-range"
                className="mt-1 w-full"
                value={{ from, to }}
                onChange={setFilters}
              />
            </>
          }
        />
      </PageBody>
    </PageShell>
  );
}
