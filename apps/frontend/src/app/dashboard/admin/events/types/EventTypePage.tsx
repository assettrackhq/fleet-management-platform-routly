import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { RecordPage } from '@/components/records';
import { RecordQueryState } from '@/components/records/detail';
import { useEventTypes } from '@/hooks';
import { eventTypeDescriptor } from './components';

const ROUTE = '/_authenticated/dashboard/admin/events/types_/$id';

export default function EventTypePage() {
  const { t } = useTranslation();
  const { id } = useParams({ from: ROUTE });
  const { tab } = useSearch({ from: ROUTE });
  const navigate = useNavigate();
  const query = useEventTypes();
  const isNew = id === 'new';
  const eventType = query.data?.data.find((row) => row.id === id);
  if (!query.data || (!isNew && !eventType))
    return <RecordQueryState isLoading={query.isLoading} error={query.error} />;
  const descriptor = eventTypeDescriptor(t, {
    eventType,
    onSaved: (row) =>
      void navigate({
        to: '/dashboard/admin/events/types/$id',
        params: { id: row.id },
        search: { tab: '' },
      }),
    onCancel: () => void navigate({ to: '/dashboard/admin/events/types' }),
  });
  return (
    <RecordPage
      descriptor={descriptor}
      parent={{ label: t('admin.eventTypes'), to: '/dashboard/admin/events/types' }}
      reference={descriptor.title}
      breadcrumbLabel={t('records.breadcrumb')}
      tab={tab}
      onTabChange={(next) =>
        void navigate({
          to: '/dashboard/admin/events/types/$id',
          params: { id },
          search: { tab: next },
          replace: true,
        })
      }
    />
  );
}
