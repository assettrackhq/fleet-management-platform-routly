import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RecordListWithPanel } from '@/components/records/RecordListWithPanel';
import { useRecordSelection } from '@/components/records/useRecordSelection';
import { Button, DeleteConfirmModal, PageBody, PageHeader, PageShell } from '@/components/ui';
import { useDeleteEventType, useEventTypes, useListQuery, useRole } from '@/hooks';
import type { EventTypeWithCategory } from '@/lib/api';
import { eventTypeColumns, eventTypeDescriptor, Filters, TripDetectionNote } from './components';

const DEFAULTS = { search: '', domain: '', page: 1 };

export default function EventTypesPage() {
  const { t } = useTranslation();
  // Filter state, in the URL — an event-type list filtered to one domain is
  // exactly the sort of thing an admin pastes into a ticket.
  const { filters, searchDraft, setSearchDraft, setFilters } = useListQuery(DEFAULTS);
  const query = useEventTypes({
    domain: filters.domain || undefined,
    search: filters.search || undefined,
  });
  const remove = useDeleteEventType();
  const { isAdmin } = useRole();
  const [deleting, setDeleting] = useState<EventTypeWithCategory | null>(null);
  const selection = useRecordSelection();
  const { selectedId, select } = selection;
  const rows = query.data?.data ?? [];
  const selected = rows.find((row) => row.id === selectedId);
  const descriptor =
    selectedId && (selectedId === 'new' || selected)
      ? eventTypeDescriptor(t, {
          eventType: selected,
          onSaved: (row) => select(row.id),
          onCancel: () => select(null),
        })
      : null;

  return (
    <PageShell>
      <PageBody>
        <PageHeader
          title={t('admin.eventTypes')}
          description={t('admin.eventTypesSubtitle')}
          actions={
            isAdmin ? (
              <Button className="min-h-11" onClick={() => select('new')}>
                {t('admin.addEventType')}
              </Button>
            ) : undefined
          }
        />
        <Filters
          search={searchDraft}
          onSearchChange={setSearchDraft}
          domainFilter={filters.domain}
          onDomainChange={(domain) => setFilters({ domain })}
        />
        <TripDetectionNote />
        <RecordListWithPanel
          selection={selection}
          descriptor={descriptor}
          tableId="event-types"
          columns={eventTypeColumns(t, {
            remove: isAdmin ? setDeleting : undefined,
            pending: remove.isPending,
          })}
          rows={rows}
          emptyTitle={t('admin.noEventTypes')}
          error={query.error?.message ?? null}
          errorTitle={t('admin.eventTypesLoadFailed')}
          onRetry={() => void query.refetch()}
          isLoading={query.isLoading}
          countText={t('admin.eventTypeCount', { count: rows.length })}
        />
        <DeleteConfirmModal
          isOpen={Boolean(deleting)}
          onClose={() => setDeleting(null)}
          title={t('admin.deleteEventType')}
          message={t('admin.deleteEventTypeConfirm', { name: deleting?.name })}
          isLoading={remove.isPending}
          onConfirm={async () => {
            if (!deleting) return;
            try {
              await remove.mutateAsync(deleting.id);
              toast.success(t('admin.eventTypeDeleted'));
              if (selectedId === deleting.id) select(null);
              setDeleting(null);
            } catch {
              toast.error(t('admin.deletionFailed'));
            }
          }}
        />
      </PageBody>
    </PageShell>
  );
}
