import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RecordPanel } from '../RecordPanel';
import type { RecordDescriptor } from '../types';

// The header's expand control is the app's router link; that it navigates
// rather than reloads is covered in recordNavigation. Here it is an anchor.
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

const descriptor: RecordDescriptor = {
  icon: <span>icon</span>,
  title: 'Truck 021',
  subtitle: 'T-021',
  record: { type: 'vehicle', id: 'v1', list: 'fleet-units' },
  sections: [
    {
      title: 'General',
      defaultOpen: true,
      fields: [{ label: 'Name', value: 'Truck 021' }],
    },
  ],
  tabs: [{ id: 'notes', label: 'Notes', render: () => <p>two notes</p> }],
};

const base = {
  descriptor,
  tab: 'home',
  onTabChange: vi.fn(),
  onClose: vi.fn(),
  homeLabel: 'Home',
  expandLabel: 'Open full page',
  windowLabel: 'Open in new window',
  closeLabel: 'Close panel',
};

describe('RecordPanel', () => {
  it('draws Home fields and links out twice', () => {
    render(<RecordPanel {...base} />);

    expect(screen.getByRole('heading', { name: 'Truck 021' })).toBeInTheDocument();
    expect(screen.getByText('T-021')).toBeInTheDocument();

    const expand = screen.getByRole('link', { name: 'Open full page' });
    expect(expand).toHaveAttribute('href', '/dashboard/vehicles/v1?list=fleet-units');
    expect(expand).not.toHaveAttribute('target');

    const popup = screen.getByRole('link', { name: 'Open in new window' });
    expect(popup).toHaveAttribute('target', '_blank');
  });

  it('expands and opens a new window on the tab being read', () => {
    render(<RecordPanel {...base} tab="notes" />);

    const href = '/dashboard/vehicles/v1?tab=notes&list=fleet-units';
    expect(screen.getByRole('link', { name: 'Open full page' })).toHaveAttribute('href', href);
    expect(screen.getByRole('link', { name: 'Open in new window' })).toHaveAttribute('href', href);
  });

  it('switches tabs through the caller and falls back to Home', () => {
    const onTabChange = vi.fn();
    const { rerender } = render(<RecordPanel {...base} onTabChange={onTabChange} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Notes' }));
    expect(onTabChange).toHaveBeenCalledWith('notes');

    rerender(<RecordPanel {...base} tab="notes" onTabChange={onTabChange} />);
    expect(screen.getByText('two notes')).toBeInTheDocument();

    rerender(<RecordPanel {...base} tab="timeline" onTabChange={onTabChange} />);
    expect(screen.getByRole('heading', { name: 'Truck 021' })).toBeInTheDocument();
    expect(screen.queryByText('two notes')).toBeNull();
  });

  it('closes on Escape', () => {
    const onClose = vi.fn();
    render(<RecordPanel {...base} onClose={onClose} />);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
