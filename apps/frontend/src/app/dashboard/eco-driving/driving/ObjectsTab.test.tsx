import { server } from '@routly/mocks/node';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { type ComponentProps, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePageBoard } from '@/components/page-board';
import { renderWithRouter } from '@/test/renderWithRouter';
import { BOARD_KEYS, useBoardBlocks } from './boardLayouts';
// The donut is a lazy chunk (recharts). Loaded here, at collection, so the
// tab's `import()` resolves from the module cache instead of racing a wait.
import '@/components/scoring/CriteriaDonut';
import { ObjectsTab as BoardlessObjectsTab } from './ObjectsTab';

// The board reads this person's saved arrangement, which needs a signed-in
// session; with none saved it lays the blocks out at their defaults.
vi.mock('@/hooks/useUserPreferences', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useUserPreferences')>()),
  useUserPreferences: () => ({ data: undefined }),
  useUpdateUserPreferences: () => ({ mutate: () => {}, isPending: false }),
}));

type TabProps = Omit<ComponentProps<typeof BoardlessObjectsTab>, 'board' | 'panel'>;

/** The tab on the board the page would hand it, with the page's panel state. */
function ObjectsTab(props: TabProps) {
  const board = usePageBoard(BOARD_KEYS.objects, useBoardBlocks(props.by));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState('home');
  const panel = {
    selectedId,
    tab,
    onSelect: (id: string | null) => {
      setSelectedId(id);
      if (!id) setTab('home');
    },
    onTab: setTab,
  };
  return <BoardlessObjectsTab {...props} board={board} panel={panel} />;
}

afterEach(() => server.resetHandlers());

const day = (offset: number) =>
  new Date(Date.now() + offset * 24 * 3_600_000).toISOString().slice(0, 10);

/** Answer the scoring profile with a `drivingScore.since`, nothing else changed. */
function serveSince(since: string) {
  server.use(
    http.get('*/v1/analysis-profiles', ({ request }) => {
      if (new URL(request.url).searchParams.get('kind') !== 'scoring') return undefined;
      const scoring = { drivingScore: { since } };
      return HttpResponse.json({ kind: 'scoring', defaults: {}, effective: scoring, profiles: [] });
    })
  );
}

/**
 * The objects tab against the shared MSW demo backend (`vitest.setup.ts`
 * already serves `/v1/analytics/driving/*` from `@routly/mocks`): the
 * figures, the blocks on the board, the worst-first ranking, its record panel,
 * and server-side rescoring.
 */
describe('ObjectsTab', () => {
  const params = { from: day(-7), to: day(0), vehicleIds: [], driverIds: [], criteria: [] };

  it('renders the fleet average and the ranked rows', async () => {
    renderWithRouter(<ObjectsTab by="drivers" params={params} />);

    expect(await screen.findByText('Average score')).toBeInTheDocument();
    expect(await screen.findByText('Costliest criterion')).toBeInTheDocument();
    // By text, and the header cell by its place: a role query walks the whole
    // board — figures, donut and every ranked row — on each poll.
    expect(await screen.findByText('Driver ranking')).toBeInTheDocument();
    expect(await screen.findByText('Score', { selector: 'th *' })).toBeInTheDocument();
    expect(await screen.findByText('Criteria impact')).toBeInTheDocument();
  });

  it('opens the clicked row in the record panel, and closes it on a second click', async () => {
    renderWithRouter(<ObjectsTab by="vehicles" params={params} />);
    expect(await screen.findByText('Vehicle ranking')).toBeInTheDocument();

    // A data row carries aria-selected; the loading row does not.
    const row = await waitFor(() => {
      const first = document.querySelector<HTMLElement>('[role="grid"] tbody tr[aria-selected]');
      if (!first) throw new Error('The ranking has no rows yet');
      return first;
    });
    const name = row.querySelector('td span')?.textContent ?? '';
    expect(name).not.toBe('');

    fireEvent.click(row);

    const title = await screen.findByRole('heading', { name });
    const panel = title.closest('aside');
    if (!panel) throw new Error('The vehicle title is outside the record panel');
    expect(within(panel).getByRole('tab', { name: 'History' })).toBeInTheDocument();

    // The same row again closes the panel it opened.
    fireEvent.click(row);
    await waitFor(() => expect(screen.queryByRole('heading', { name })).not.toBeInTheDocument());
  });

  it('sends the enabled criteria to the summary endpoint', async () => {
    const seen: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.url.includes('/driving/summary')) seen.push(request.url);
    });
    renderWithRouter(<ObjectsTab by="drivers" params={{ ...params, criteria: ['speeding'] }} />);
    await screen.findByText('Average score');
    expect(seen.some((url) => new URL(url).searchParams.get('criteria') === 'speeding')).toBe(true);
    server.events.removeAllListeners();
  });

  it('shows the data with a notice when the period starts before since', async () => {
    serveSince(new Date(Date.now() - 3 * 24 * 3_600_000).toISOString());
    renderWithRouter(<ObjectsTab by="drivers" params={params} />);
    expect(await screen.findByRole('status')).toHaveTextContent(/days before it are not counted/);
    expect(await screen.findByText('Average score')).toBeInTheDocument();
  });

  it('shows the collecting state only when the period ends before since', async () => {
    serveSince(new Date(Date.now() + 3 * 24 * 3_600_000).toISOString());
    renderWithRouter(<ObjectsTab by="drivers" params={params} />);
    expect(await screen.findByText(/Collecting data since/)).toBeInTheDocument();
    expect(screen.queryByText('Average score')).not.toBeInTheDocument();
  });
});
