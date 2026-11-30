// The demo backend this screen fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { server } from '@routly/mocks/node';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MaintenancePage from '@/app/dashboard/maintenance/page';
import { RecordEditor } from '@/components/maintenance/RecordEditor';
import { renderWithRouter } from '@/test/renderWithRouter';
import { createWrapper } from '@/test/utils';

// The page reads the role through the auth context, which tests do not mount.
// A manager everywhere: the backend guards the routes, the screen only hides
// what the server would refuse.
vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({
    role: 'MANAGER',
    isLoading: false,
    isAtLeast: () => true,
    isAdmin: false,
    isSuperAdmin: false,
  }),
}));

// The journal's column choice lives in user preferences, behind the auth
// context tests do not mount: every column, nothing saved.
vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: [], setColumns: vi.fn() }),
}));

const renderPage = () => renderWithRouter(<MaintenancePage />);

afterEach(() => server.events.removeAllListeners());

/**
 * The three tabs against the shared MSW demo backend: the overview tiles and
 * lists, the intervals with counters read from the full list, and the journal
 * with its presets, filters and export.
 */
describe('maintenance tabs', () => {
  it('opens on the journal, as a record table', async () => {
    renderPage();

    // By text, then up to the table it sits in: a role query walks the whole
    // page, journal rows included, on every poll while it renders.
    const row = await screen.findByText('Windscreen replacement');
    expect(row.closest('[role="grid"]')).not.toBeNull();
    expect(screen.getByText('Journal', { selector: '[role="tab"]' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('shows the summary counters, the attention list and the latest rows', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('tab', { name: 'Overview' }));

    // Four tiles, fed by the summary route: 6 plans, 1 overdue, 1 due soon.
    expect(await screen.findByText('Needs attention')).toBeInTheDocument();
    const tiles = await screen.findAllByRole('button', { name: /Overdue/ });
    expect(tiles.length).toBeGreaterThan(0);
    expect(await screen.findByText('Latest work')).toBeInTheDocument();
    expect(await screen.findByText('Windscreen replacement')).toBeInTheDocument();
  });

  it('opens the intervals with the tile filter when a tile is clicked', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('tab', { name: 'Overview' }));
    const overdueTile = await screen.findByRole('button', { name: /Overdue/ });
    fireEvent.click(overdueTile);

    // The intervals tab, already filtered: the counter still reads the fleet.
    expect(await screen.findByRole('radiogroup')).toBeInTheDocument();
    expect(await screen.findByText(/Overdue \(1\)/)).toBeInTheDocument();
    expect(await screen.findByText(/Due soon \(1\)/)).toBeInTheDocument();
  });

  it('lists every leg with its progress on the intervals tab', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('tab', { name: 'Intervals' }));
    expect(await screen.findByText('Tyre rotation')).toBeInTheDocument();
    // The tab and the legs column share the word — both have to be there.
    expect((await screen.findAllByText('Intervals')).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('progressbar').length).toBeGreaterThan(0);
    expect(await screen.findByPlaceholderText('Search machines…')).toBeInTheDocument();
  });

  it('filters the journal by period and offers the export formats', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('tab', { name: 'Journal' }));
    // The 30-day preset only sees the recent rows; the year sees them all.
    expect(await screen.findByText('Windscreen replacement')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('radio', { name: 'Year' }));
    await waitFor(() => expect(screen.getByText('Tyre rotation')).toBeInTheDocument());

    fireEvent.keyDown(screen.getByRole('button', { name: 'Export' }), { key: 'Enter' });
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent?.split('.')[0])).toEqual(
      expect.arrayContaining(['CSV', 'Excel', 'PDF'])
    );
  });

  it('asks the server for the journal order a header click names', async () => {
    const seen: string[] = [];
    server.events.on('request:start', ({ request }) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith('/v1/maintenance/records')) seen.push(url.search);
    });
    renderPage();

    // The journal orders on the server: the click has to reach the request.
    const header = await screen.findByRole('columnheader', { name: /Cost/i });
    fireEvent.click(header);

    await waitFor(() =>
      expect(seen.some((query) => query.includes('sort=cost') && query.includes('dir=asc'))).toBe(
        true
      )
    );
    expect(header).toHaveAttribute('aria-sort', 'ascending');
  });

  it('opens a record from the journal row', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('tab', { name: 'Journal' }));
    const row = await screen.findByText('Windscreen replacement');
    fireEvent.click(row.closest('tr') ?? row);
    expect(await screen.findByText('Edit record')).toBeInTheDocument();
  });
});

describe('RecordEditor totals', () => {
  it('totals the rows live and locks the hand total while rows exist', async () => {
    render(
      <RecordEditor
        record={null}
        preset={{ vehicleId: '', planId: null, name: 'Test', odometerKm: null, engineHours: null }}
        plans={[]}
        onCancel={() => {}}
        onSubmit={async () => {}}
      />,
      { wrapper: createWrapper() }
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Add part' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Oil filter' } });
    fireEvent.change(screen.getByLabelText('Qty'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: '42.40' } });

    // No currency until one is typed: the backend fills in the organisation's.
    expect(await screen.findByText('Total: 84.80')).toBeInTheDocument();
    expect(screen.getByLabelText('Total')).toBeDisabled();

    // Removing the last row hands the total back to the hand field.
    fireEvent.click(screen.getByRole('button', { name: 'Remove row' }));
    await waitFor(() => expect(screen.getByLabelText('Total')).not.toBeDisabled());
  });
});
