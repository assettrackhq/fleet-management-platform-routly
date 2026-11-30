import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FilterBar } from '../FilterBar';

const setNarrow = (narrow: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: narrow && query.includes('max-width'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};

const filters = <input aria-label="Vehicle" />;
const actions = <button type="button">Export</button>;

afterEach(() => vi.restoreAllMocks());

describe('FilterBar', () => {
  it('lays filters, search and actions out inline on a wide screen', () => {
    setNarrow(false);
    render(
      <FilterBar filters={filters} search={<input aria-label="Search" />} actions={actions} />
    );

    expect(screen.getByLabelText('Vehicle')).toBeInTheDocument();
    expect(screen.getByLabelText('Search')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Filters/ })).not.toBeInTheDocument();
  });

  it('keeps only search, Filters and ⋯ in the row on a phone', () => {
    setNarrow(true);
    render(
      <FilterBar filters={filters} search={<input aria-label="Search" />} actions={actions} />
    );

    expect(screen.getByLabelText('Search')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Filters/ })).toBeInTheDocument();
    expect(screen.queryByLabelText('Vehicle')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
  });

  it('shows how many filters are active on the Filters button', () => {
    setNarrow(true);
    render(<FilterBar filters={filters} activeCount={3} />);

    expect(screen.getByRole('button', { name: /Filters/ })).toHaveTextContent('3');
  });

  it('opens the filters in a sheet; Reset is disabled until one is active, Done closes', () => {
    setNarrow(true);
    const onReset = vi.fn();
    const { rerender } = render(<FilterBar filters={filters} onReset={onReset} />);

    fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
    expect(screen.getByLabelText('Vehicle')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset' })).toBeDisabled();

    rerender(<FilterBar filters={filters} onReset={onReset} activeCount={2} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(onReset).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByLabelText('Vehicle')).not.toBeInTheDocument();
  });

  it('puts the actions behind the ⋯ button', () => {
    setNarrow(true);
    render(<FilterBar filters={filters} actions={actions} />);

    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
  });
});
