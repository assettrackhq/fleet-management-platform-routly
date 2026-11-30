import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { RecordPage } from '@/components/records';
import { RecordQueryState } from '@/components/records/detail';
import { useReportTemplate, useReportTemplates } from '@/hooks/useReportTemplates';
import { templateDescriptor } from '../components';

const ROUTE = '/_authenticated/dashboard/reports/templates/$id';
export default function TemplatePage() {
  const { t } = useTranslation();
  const { id } = useParams({ from: ROUTE });
  const { tab } = useSearch({ from: ROUTE });
  const navigate = useNavigate();
  const query = useReportTemplate(id);
  const templates = useReportTemplates();
  const isNew = id === 'new';
  if ((!isNew && !query.data) || !templates.data)
    return (
      <RecordQueryState
        isLoading={query.isLoading || templates.isLoading}
        error={query.error ?? templates.error}
      />
    );
  const descriptor = templateDescriptor(t, {
    template: isNew ? undefined : query.data,
    timeZone: templates.data.organizationTimeZone,
    onSaved: (row) =>
      void navigate({
        to: '/dashboard/reports/templates/$id',
        params: { id: row.id },
        search: { tab: '' },
      }),
    onCancel: () => void navigate({ to: '/dashboard/reports' }),
  });
  return (
    <RecordPage
      descriptor={descriptor}
      parent={{ label: t('reports.title'), to: '/dashboard/reports' }}
      reference={descriptor.title}
      breadcrumbLabel={t('records.breadcrumb')}
      tab={tab}
      onTabChange={(next) =>
        void navigate({
          to: '/dashboard/reports/templates/$id',
          params: { id },
          search: { tab: next },
          replace: true,
        })
      }
    />
  );
}
