// The demo backend this screen fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { server } from '@routly/mocks/node';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithRouter } from '@/test/renderWithRouter';
import { FuelEventsView } from '../FuelEventsView';

// The column choice lives in user preferences, behind the auth context tests
// do not mount: every column, nothing saved.
vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: [], setColumns: vi.fn() }),
}));

/** The query of every events list request the table makes. */
function watchEvents() {
  const seen: string[] = [];
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/v1/fuel/events')) seen.push(url.search);
  });
  return seen;
}

afterEach(() => server.events.removeAllListeners());

/**
 * The order is the server's: a header click has to reach the request, not
 * just the arrow beside the label. The events table used to hand the grid
 * `sort={null}`, so every column was silent and every click did nothing.
 */
describe('fuel events order', () => {
  it('asks the server for the column a header click names', async () => {
    const seen = watchEvents();
    renderWithRouter(<FuelEventsView views={null} />);

    const header = await screen.findByRole('columnheader', { name: /Volume/i });
    expect(header).not.toHaveAttribute('aria-sort');

    fireEvent.click(header);

    await waitFor(() =>
      expect(seen.some((query) => query.includes('sort=volume') && query.includes('dir=asc'))).toBe(
        true
      )
    );
    expect(header).toHaveAttribute('aria-sort', 'ascending');
  });
});
