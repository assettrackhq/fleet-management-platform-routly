import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RecordPage } from '../RecordPage';
import type { RecordDescriptor } from '../types';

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
  subtitle: '7 Oct · 120 km',
  record: { type: 'trip', id: 't1' },
  sections: [{ title: 'General', defaultOpen: true, fields: [{ label: 'Driver', value: 'Anna' }] }],
  tabs: [
    { id: 'map', label: 'Map', render: () => <p>the route</p> },
    { id: 'notes', label: 'Notes', render: () => <p>two notes</p> },
  ],
};

const base = {
  descriptor,
  parent: { label: 'Trips', to: '/dashboard/trips' },
  reference: '#abc123',
  breadcrumbLabel: 'Breadcrumb',
  onTabChange: vi.fn(),
};

describe('RecordPage', () => {
  it('reads as breadcrumb, fields on one side and tabs on the other', () => {
    render(<RecordPage {...base} />);

    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumbs).getByRole('link', { name: 'Trips' })).toHaveAttribute(
      'href',
      '/dashboard/trips'
    );
    expect(within(crumbs).getByText('#abc123')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Truck 021' })).toBeInTheDocument();
    expect(screen.getByText('Anna')).toBeInTheDocument();
    // No tab asked for: the first one.
    expect(screen.getByText('the route')).toBeInTheDocument();
  });

  it('opens the tab in the URL and reports a switch', () => {
    const onTabChange = vi.fn();
    render(<RecordPage {...base} tab="notes" onTabChange={onTabChange} />);

    expect(screen.getByText('two notes')).toBeInTheDocument();
    expect(screen.queryByText('the route')).toBeNull();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Map' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Map' }));
    expect(onTabChange).toHaveBeenCalledWith('map');
  });
});
