import { fireEvent, render, screen } from '@testing-library/react';
import { Car, LayoutGrid } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommandPalette } from '../CommandPalette';
import type { CommandResult } from '../types';

/**
 * The palette is a keyboard tool, so what is worth testing is the keyboard: a
 * highlight that walks the whole flat list across its group headings, an Enter
 * that goes where the highlight is, and an Escape that clears the query before
 * it throws away the dialog — somebody who mistyped wants an empty box, not to
 * start again.
 */

const RESULTS: CommandResult[] = [
  { id: 'v1', label: 'Volvo FH16', detail: 'WZ 1234A', icon: Car, to: '/v/1', group: 'vehicles' },
  { id: 'v2', label: 'Volvo FH 460', icon: Car, to: '/v/2', group: 'vehicles' },
  { id: 'p1', label: 'Trips', icon: LayoutGrid, to: '/dashboard/trips', group: 'pages' },
];

const found = (results: CommandResult[], isFetching = false) => ({ results, isFetching });
const results = vi.fn((_query: string) => found(RESULTS));
vi.mock('../useCommandResults', () => ({
  useCommandResults: (query: string) => results(query),
}));

afterEach(() => results.mockImplementation(() => found(RESULTS)));

function open(onNavigate = vi.fn(), onClose = vi.fn()) {
  render(<CommandPalette onClose={onClose} onNavigate={onNavigate} />);
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'vol' } });
  return { input, onNavigate, onClose };
}

const active = () => screen.getByRole('combobox').getAttribute('aria-activedescendant');

describe('CommandPalette', () => {
  it('opens on the first result and never moves the focus off the input', () => {
    const { input } = open();
    expect(document.activeElement).toBe(input);
    expect(active()).toContain('v1');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(input);
    expect(active()).toContain('v2');
  });

  it('walks straight from the last vehicle into the pages below it', () => {
    const { input } = open();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(active()).toContain('p1');
  });

  it('wraps rather than stopping at either end', () => {
    const { input } = open();
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(active()).toContain('p1');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(active()).toContain('v1');
  });

  it('goes where the highlight is, and closes behind itself', () => {
    const { input, onNavigate, onClose } = open();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onNavigate).toHaveBeenCalledWith('/v/2', undefined);
    expect(onClose).toHaveBeenCalled();
  });

  it('clears the query on the first Escape and closes on the second', () => {
    const { input, onClose } = open();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveValue('');
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('files the results under headings without counting them as options', () => {
    open();
    expect(screen.getAllByRole('option')).toHaveLength(RESULTS.length);
    expect(screen.getByText('Vehicles')).toBeInTheDocument();
    expect(screen.getByText('Screens')).toBeInTheDocument();
  });

  it('says so when a query matches nothing', () => {
    results.mockImplementation(() => found([]));
    render(<CommandPalette onClose={vi.fn()} onNavigate={vi.fn()} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzz' } });

    expect(screen.getByText(/Nothing matched/)).toBeInTheDocument();
  });
});
