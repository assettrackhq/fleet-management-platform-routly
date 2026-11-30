import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardRoles } from '../cardRoles';
import { RecordTable } from '../RecordTable';
import type { RecordColumn } from '../types';
import { base, type Row } from './recordTableFixtures';

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: [], setColumns: vi.fn() }),
}));

const phone = () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('max-width'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};

afterEach(() => vi.restoreAllMocks());

const col = (key: string, mobile?: RecordColumn<Row>['mobile']): RecordColumn<Row> => ({
  key,
  header: key,
  mobile,
  render: () => key,
});

describe('cardRoles', () => {
  it('reads the first column as the title, a status key as the chip, and caps the rest', () => {
    const roles = cardRoles([
      col('select'),
      col('name'),
      col('a'),
      col('status'),
      col('b'),
      col('c'),
      col('d'),
    ]);
    expect(roles.select?.key).toBe('select');
    expect(roles.title?.key).toBe('name');
    expect(roles.status?.key).toBe('status');
    expect(roles.primary.map((c) => c.key)).toEqual(['a', 'b', 'c']);
  });

  it('obeys a column hint over its position', () => {
    const roles = cardRoles([col('name'), col('x', 'hidden'), col('y', 'meta'), col('z', 'title')]);
    expect(roles.title?.key).toBe('z');
    expect(roles.meta.map((c) => c.key)).toEqual(['y']);
    expect(roles.primary.map((c) => c.key)).toEqual(['name']);
  });
});

describe('RecordTable on a phone', () => {
  it('draws cards, not a table, and a tap opens the record', () => {
    phone();
    const onSelect = vi.fn();
    render(<RecordTable {...base} onSelect={onSelect} />);

    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Bravo'));
    expect(onSelect).toHaveBeenCalledWith(base.rows[0]);
  });

  it('moves sorting to a control above the cards', () => {
    phone();
    const onSortChange = vi.fn();
    render(<RecordTable {...base} onSortChange={onSortChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Ascending' }));
    expect(onSortChange).toHaveBeenCalledWith({ field: 'name', direction: 'desc' });
  });

  it('hides a meta value that is only a dash', () => {
    phone();
    const columns = [
      ...base.columns,
      { key: 'vendor', header: 'Garage', mobile: 'meta' as const, render: () => <span>—</span> },
    ];
    render(<RecordTable {...base} columns={columns} />);

    for (const dash of screen.getAllByText('—')) expect(dash).not.toBeVisible();
  });
});
