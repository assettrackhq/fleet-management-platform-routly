import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { describeActivity } from '@/components/journal/describeActivity';
import { RecordPage } from '@/components/records';
import { RecordQueryState } from '@/components/records/detail';
import { useActivity } from '@/hooks';
import { useEventTypeLabel } from '@/lib/eventLabel';

const ROUTE = '/_authenticated/dashboard/activities/$id';

/**
 * One activity on the record layout. It has no list of its own yet, so the
 * breadcrumb leads back to its vehicle, where the day list opened it.
 */
export default function ActivityRecordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const typeLabel = useEventTypeLabel();
  const { id } = useParams({ from: ROUTE });
  const { tab, t: focusAt } = useSearch({ from: ROUTE });
  const { data: activity, isLoading, error } = useActivity(id);

  if (!activity) return <RecordQueryState isLoading={isLoading} error={error} />;

  const descriptor = describeActivity(t, activity, {
    // Activity types are slugs (`harsh-braking`); the catalogue names their
    // event twins (`HARSH_BRAKING`).
    typeLabel: typeLabel(activity.type.toUpperCase().replaceAll('-', '_')),
    focusAt,
  });

  return (
    <RecordPage
      descriptor={descriptor}
      parent={{
        label: activity.Vehicle?.name ?? t('common.vehicle'),
        to: `/dashboard/vehicles/${activity.vehicleId}`,
      }}
      reference={`#${activity.id.slice(-6)}`}
      breadcrumbLabel={t('records.breadcrumb')}
      tab={tab}
      onTabChange={(next) =>
        void navigate({
          to: '/dashboard/activities/$id',
          params: { id },
          search: (previous) => ({ ...previous, tab: next === 'map' ? undefined : next }),
          replace: true,
        })
      }
    />
  );
}
