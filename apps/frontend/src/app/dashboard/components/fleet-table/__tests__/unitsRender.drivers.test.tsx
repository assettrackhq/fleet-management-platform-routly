import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import type { FleetRow } from '../types';
import { UnitsTable, vehicles } from './unitsRender.support';

// The table links to a vehicle page; the route tree is irrelevant here.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...rest }: { children: ReactNode }) => <a {...rest}>{children}</a>,
  useNavigate: () => vi.fn(),
}));

vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: [], setColumns: vi.fn() }),
}));

/**
 * Who is driving, and since when, as the Units table draws it.
 *
 * A key card or a person's hand puts a driver behind the wheel, and the
 * table used to read neither, so a key identification never reached the screen.
 */
describe('units driver columns', () => {
  const since = '2026-10-07T06:00:00.000Z';

  function driven(current: NonNullable<FleetRow['currentDriver']>): FleetRow[] {
    const [base] = vehicles;
    return [{ ...base, live: base.live && { ...base.live, currentDriver: current } }];
  }

  it('shows who is driving and since when', () => {
    render(<UnitsTable rows={driven({ id: 'd1', name: 'Anna', since, source: 'DEVICE_KEY' })} />);

    expect(screen.getByRole('columnheader', { name: /^driver$/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /driving since/i })).toBeInTheDocument();
    expect(screen.getByText('Anna')).toBeInTheDocument();
  });

  it('names how the driver was identified, and the exact moment on hover', () => {
    render(<UnitsTable rows={driven({ id: 'd1', name: 'Anna', since, source: 'DEVICE_KEY' })} />);

    expect(screen.getByTitle('Identified by key card')).toBeInTheDocument();
    expect(
      screen.getByTitle(formatDateTime(new Date(since), DATETIME_SECONDS))
    ).toBeInTheDocument();
  });
});

describe('units driver columns — freshness and accessibility', () => {
  const since = '2026-10-07T06:00:00.000Z';
  const anna = { id: 'd1', name: 'Anna', since, source: 'DEVICE_KEY' } as const;

  it('drops the driver when the live snapshot says nobody is driving', () => {
    // The live snapshot is never cached; the list row behind it is cached for
    // about ten seconds. When a stint ends, live answers null first — falling
    // back to the list row keeps the former driver on screen, still counting.
    const [base] = vehicles;
    render(
      <UnitsTable
        rows={[
          {
            ...base,
            currentDriver: anna,
            live: base.live && { ...base.live, currentDriver: null },
          },
        ]}
      />
    );

    expect(screen.queryByText('Anna')).not.toBeInTheDocument();
  });

  it('still reads the list row when the snapshot has no row at all', () => {
    // A unit the live poll filtered out is not a unit with no driver.
    const [base] = vehicles;
    render(<UnitsTable rows={[{ ...base, currentDriver: anna, live: undefined }]} />);

    expect(screen.getByText('Anna')).toBeInTheDocument();
  });

  it('names the driver source to a screen reader, not only on hover', () => {
    // `title` on a bare span is a tooltip and nothing else: the icon is the
    // only thing that distinguishes a key card from a default pairing, so it
    // needs a name a screen reader can reach.
    const [base] = vehicles;
    render(
      <UnitsTable rows={[{ ...base, live: base.live && { ...base.live, currentDriver: anna } }]} />
    );

    expect(screen.getByRole('img', { name: 'Identified by key card' })).toBeInTheDocument();
  });
});
