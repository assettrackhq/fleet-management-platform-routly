import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { UnitsTable } from './unitsRender.support';

// The table links to a vehicle page; the route tree is irrelevant here.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...rest }: { children: ReactNode }) => <a {...rest}>{children}</a>,
  useNavigate: () => vi.fn(),
}));

vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: [], setColumns: vi.fn() }),
}));

describe('units cell rendering through the shared table', () => {
  it('renders the current reading with its unit', () => {
    render(<UnitsTable />);
    expect(screen.getByText('62.4 L')).toBeInTheDocument();
  });

  it('renders a boolean channel as a word rather than a number', () => {
    render(<UnitsTable />);
    expect(screen.getByText('On')).toBeInTheDocument();
  });

  it("prefers the fleet's own name for a place over a coordinate", () => {
    render(<UnitsTable />);
    expect(screen.getByText('Stockholm depot')).toBeInTheDocument();
  });

  it('names the last event rather than showing its raw type', () => {
    render(<UnitsTable />);
    expect(screen.getByText('Trip start')).toBeInTheDocument();
  });

  it('leaves a vehicle with no live data blank rather than showing zeroes', () => {
    render(<UnitsTable />);
    const rows = screen.getAllByRole('row');
    const stopped = rows.find((row) => row.textContent?.includes('Truck 022'));
    expect(stopped?.textContent?.match(/—/g)?.length).toBeGreaterThanOrEqual(3);
  });
});
