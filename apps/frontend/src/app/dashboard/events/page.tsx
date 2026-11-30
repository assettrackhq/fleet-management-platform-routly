import { useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PageBody, PageHeader, PageShell } from '@/components/ui';
import { JournalTable, type JournalViewState } from './journal';
import { fromSearch, toSearch } from './journalSearch';

const ROUTE = '/_authenticated/dashboard/events/';

/**
 * Events: everything that happened across the fleet in one table — parkings,
 * stops, idling, geofence visits, the events configured in Event setup and
 * the alerts they raised. Filters, order, page and the open row all live in
 * the URL, so a view is a link.
 */
export default function EventsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const search = useSearch({ from: ROUTE });
  const state = fromSearch(search);

  const onStateChange = (next: JournalViewState) =>
    void navigate({ to: '/dashboard/events', search: toSearch(next), replace: true });

  return (
    <PageShell>
      <PageBody fill>
        <PageHeader title={t('journal.title')} />
        <JournalTable state={state} onStateChange={onStateChange} />
      </PageBody>
    </PageShell>
  );
}
