import { useNavigate, useSearch } from '@tanstack/react-router';
import { FuelEventsView } from './events/FuelEventsView';
import { type FuelView, FuelViewTabs } from './FuelViewTabs';
import { FuelSummaryView } from './summary/FuelSummaryView';

const ROUTE = '/_authenticated/dashboard/fuel/';

/**
 * The fuel section opens on its records — the fills and drains — with the
 * KPIs and charts one tab away. The period and the vehicle, group and driver
 * filters travel between the two; the panel and the page do not.
 */
export default function FuelPage() {
  const navigate = useNavigate();
  const { view = 'events' } = useSearch({ from: ROUTE });

  const switchView = (next: FuelView) =>
    void navigate({
      to: '/dashboard/fuel',
      // `previous` is every route's search at once, and their `sort` keys disagree.
      search: ((previous: Record<string, unknown>) => ({
        ...previous,
        view: next === 'events' ? undefined : next,
        record: undefined,
        tab: undefined,
        page: undefined,
      })) as never,
      replace: true,
    });

  const views = <FuelViewTabs view={view} onChange={switchView} />;
  return view === 'summary' ? <FuelSummaryView views={views} /> : <FuelEventsView views={views} />;
}
