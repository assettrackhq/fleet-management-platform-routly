import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// The ranking's column choice lives in user preferences, behind the auth
// context tests do not mount: every column, nothing saved.
vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: [], setColumns: vi.fn() }),
}));

import type { DrivingSummaryRow } from '@/lib/api';
import { renderWithRouter } from '@/test/renderWithRouter';
import { ObjectsTable } from './ObjectsTable';

function row(id: string, name: string | null, score: number | null): DrivingSummaryRow {
  return {
    id,
    name,
    extra: {},
    trips: 3,
    distanceKm: 120,
    durationSec: 7200,
    violations: 1,
    score,
    level: score === null ? null : 'good',
    criteria: { speeding: { count: 1, amount: 2, cost: 1.5 } },
    cost: 1.5,
    rate: 0.8,
    per100: { trips: 2.5, cost: 1.25, violations: 0.8 },
  };
}

const NAMES = new Map([['speeding', 'Speeding']]);
const COLORS = new Map([['speeding', 0]]);

describe('ObjectsTable', () => {
  it('links a driver to its card and opens the row in the panel', async () => {
    const onRowClick = vi.fn();
    renderWithRouter(
      <ObjectsTable
        by="drivers"
        rows={[row('driver-1', 'Anna', 90), row('unassigned', null, 70)]}
        nameBySlug={NAMES}
        colorBySlug={COLORS}
        onRowClick={onRowClick}
        isFetching={false}
      />
    );
    const links = await screen.findAllByRole('link', { name: 'Open driver card' });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/dashboard/drivers/driver-1');

    const aRow = (name: string) => {
      const row = screen.getByText(name).closest('tr');
      if (!row) throw new Error(`${name} is not in a row`);
      return row;
    };

    fireEvent.click(aRow('Anna'));
    expect(onRowClick).toHaveBeenCalledWith(expect.objectContaining({ id: 'driver-1' }));

    // Trips with no driver stand for no record: the row opens nothing.
    fireEvent.click(aRow('Unassigned'));
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });

  it('sorts from a keyboard-reachable header that reports aria-sort', async () => {
    renderWithRouter(
      <ObjectsTable
        by="vehicles"
        rows={[row('a', 'A', 90), row('b', 'B', 40)]}
        nameBySlug={NAMES}
        colorBySlug={COLORS}
        onRowClick={() => {}}
        isFetching={false}
      />
    );
    const header = await screen.findByRole('columnheader', { name: 'Score' });
    expect(header).toHaveAttribute('aria-sort', 'ascending');
    expect(header).toHaveAttribute('tabindex', '0');
    const firstName = () =>
      within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row')[0].textContent;
    expect(firstName()).toContain('B');
    fireEvent.keyDown(header, { key: 'Enter' });
    expect(header).toHaveAttribute('aria-sort', 'descending');
    expect(firstName()).toContain('A');
  });
});
