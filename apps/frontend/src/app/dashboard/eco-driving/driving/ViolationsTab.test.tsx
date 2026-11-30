import { server } from '@routly/mocks/node';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { type ComponentProps, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePageBoard } from '@/components/page-board';
import { renderWithRouter } from '@/test/renderWithRouter';
import { BOARD_KEYS, useBoardBlocks } from './boardLayouts';
import { ViolationsTab as BoardlessViolationsTab } from './ViolationsTab';

// jsdom has no WebGL: the pin map never builds, only its side list renders.
vi.mock('@/components/map/useMapInstance', () => ({
  useMapInstance: () => ({
    containerRef: { current: null },
    mapRef: { current: null },
    isLoaded: false,
  }),
  useMapAppearance: () => ({ mapStyle: '', isDarkMap: false }),
}));

// The board and the log's columns read this person's saved preferences,
// which need a signed-in session; with none saved both start at defaults.
const savePreferences = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useUserPreferences', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useUserPreferences')>()),
  useUserPreferences: () => ({ data: undefined }),
  useUpdateUserPreferences: () => ({ mutate: savePreferences, isPending: false }),
}));

type TabProps = Omit<ComponentProps<typeof BoardlessViolationsTab>, 'board' | 'panel'>;

/** The tab on the board the page would hand it, with the page's panel state. */
function ViolationsTab(props: TabProps) {
  const board = usePageBoard(BOARD_KEYS.violations, useBoardBlocks('violations'));
  const [selectedId, onSelect] = useState<string | null>(null);
  const [tab, onTab] = useState('home');
  return (
    <BoardlessViolationsTab {...props} board={board} panel={{ selectedId, tab, onSelect, onTab }} />
  );
}

afterEach(() => server.resetHandlers());

/**
 * The log, found by one of its header cells. A role query walks the whole
 * board — the log, its side list and the panel — on every poll while the
 * feed renders, which is what made these tests slow.
 */
async function findLog() {
  const header = await screen.findByText('Magnitude', { selector: 'th *' });
  const grid = header.closest<HTMLElement>('[role="grid"]');
  if (!grid) throw new Error('The Magnitude header is outside the log');
  return grid;
}

/**
 * The violations tab against the shared MSW demo backend: the newest-first
 * log and its column picker, and the map degrading on its own. The tab's
 * filters live in the page's filter card — see `DrivingFilters.test.tsx`.
 */
describe('ViolationsTab', () => {
  // The demo fixtures anchor to now (see `ANCHOR` in mocks/driving): the
  // window below always covers their recent fortnight.
  const params = {
    from: new Date(Date.now() - 31 * 24 * 3_600_000).toISOString().slice(0, 10),
    to: new Date().toISOString().slice(0, 10),
    vehicleIds: [],
    driverIds: [],
    criteria: [],
    severity: [],
    minValue: undefined,
  };

  it('renders the feed with magnitude and weight columns', async () => {
    renderWithRouter(<ViolationsTab params={params} />);
    const table = await findLog();
    expect(within(table).getByText('Weight', { selector: 'th *' })).toBeInTheDocument();
  });

  it('reads severities as words in the log', async () => {
    renderWithRouter(<ViolationsTab params={params} />);
    const table = await findLog();
    expect(within(table).queryByText('HIGH')).not.toBeInTheDocument();
  });

  it('saves a hidden column to the user preferences, not the browser', async () => {
    renderWithRouter(<ViolationsTab params={params} />);
    const table = await findLog();
    expect(within(table).getByText('Weight', { selector: 'th *' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Columns'));
    fireEvent.click(await screen.findByLabelText('Weight'));
    const saved = savePreferences.mock.lastCall?.[0]?.tableColumns?.violations;
    expect(saved).toContain('cost');
    expect(saved).not.toContain('weight');
    expect(localStorage.getItem('routly:violations-columns')).toBeNull();
  });

  it('keeps the feed when only the map pins fail', async () => {
    server.use(
      http.get('*/v1/analytics/driving/violations/map', () =>
        HttpResponse.json({ title: 'Boom', status: 500 }, { status: 500 })
      )
    );
    renderWithRouter(<ViolationsTab params={params} />);
    expect(await findLog()).toBeInTheDocument();
  });

  it('opens a violation in the record panel, with its replay on Map', async () => {
    renderWithRouter(<ViolationsTab params={params} />);
    const table = await findLog();
    // A data row carries aria-selected; the loading row does not.
    const firstRow = await waitFor(() => {
      const row = table.querySelector('tbody tr[aria-selected]');
      if (!row) throw new Error('The log has no rows yet');
      return row;
    });
    fireEvent.click(firstRow);
    // The panel is the <aside> around its own content; its tab list is short.
    const panel = (await screen.findByText('Score impact')).closest('aside');
    if (!panel) throw new Error('Score impact is outside the record panel');
    expect(within(panel).getByRole('tab', { name: 'Map' })).toBeInTheDocument();
  });
});
