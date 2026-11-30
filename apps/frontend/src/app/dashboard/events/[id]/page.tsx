import { capturedSensorValuesOf } from '@routly/shared';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { describeEvent } from '@/components/journal/describeEvent';
import { RecordPage } from '@/components/records';
import { capturedSensorSection, RecordQueryState } from '@/components/records/detail';
import { useEvent, useVehicle } from '@/hooks';
import { useEventTypeLabel } from '@/lib/eventLabel';

const ROUTE = '/_authenticated/dashboard/events/$id';

/**
 * One event on the record layout — fuel fills and drains included. The
 * breadcrumb leads back to its vehicle, whose journal lists it.
 */
export default function EventRecordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const typeLabel = useEventTypeLabel();
  const { id } = useParams({ from: ROUTE });
  const { tab, t: focusAt } = useSearch({ from: ROUTE });
  const { data: event, isLoading, error } = useEvent(id);
  const { data: vehicle } = useVehicle(event?.vehicleId);

  if (!event) return <RecordQueryState isLoading={isLoading} error={error} />;

  const vehicleName = vehicle?.name ?? t('common.vehicle');
  const described = describeEvent(t, event, {
    typeLabel: typeLabel(event.type),
    vehicleName,
    focusAt,
  });
  // The sensor values the event captured at its moment, under its own fields.
  const captured = capturedSensorSection(t, capturedSensorValuesOf(event.data));
  const descriptor = { ...described, sections: [...described.sections, ...captured] };

  return (
    <RecordPage
      descriptor={descriptor}
      parent={{ label: vehicleName, to: `/dashboard/vehicles/${event.vehicleId}` }}
      reference={`#${event.id.slice(-6)}`}
      breadcrumbLabel={t('records.breadcrumb')}
      tab={tab}
      onTabChange={(next) =>
        void navigate({
          to: '/dashboard/events/$id',
          params: { id },
          search: (previous) => ({ ...previous, tab: next === 'map' ? undefined : next }),
          replace: true,
        })
      }
    />
  );
}
