// The demo backend this screen fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DocumentExpiry } from '@/components/expiry/DocumentExpiry';
import { renderWithRouter } from '@/test/renderWithRouter';
import { createWrapper } from '@/test/utils';
import { CostsTab } from '../CostsTab';
import { TemplateModal } from '../TemplateModal';
import { TemplatesTab } from '../TemplatesTab';

vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({
    role: 'MANAGER',
    isLoading: false,
    isAtLeast: () => true,
    isAdmin: false,
    isSuperAdmin: false,
  }),
}));

/**
 * The stage-5 tabs against the shared MSW demo backend: spend per vehicle
 * with per-currency totals, and the template list with its seeded shapes.
 */
describe('costs tab', () => {
  it('lists per-vehicle spend with a totals row', async () => {
    renderWithRouter(<CostsTab />);

    expect(await screen.findByText('Services')).toBeInTheDocument();
    expect(await screen.findByText('per 1,000 km')).toBeInTheDocument();
    // The 90-day preset sees the two recent journal rows, both in euros.
    expect(await screen.findByText(/Total \(EUR\)/)).toBeInTheDocument();
  });
});

describe('templates tab', () => {
  it('lists the seeded templates with their intervals', async () => {
    renderWithRouter(<TemplatesTab />);

    expect(await screen.findByText('Oil and filter change')).toBeInTheDocument();
    expect(await screen.findByText('Brake inspection')).toBeInTheDocument();
    expect(await screen.findAllByRole('button', { name: /Apply/ })).not.toHaveLength(0);
  });

  it('opens a blank template modal for a new shape', async () => {
    render(<TemplateModal isOpen template={null} onClose={() => {}} onSubmit={async () => {}} />, {
      wrapper: createWrapper(),
    });

    expect(await screen.findByText('New template')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Oil change')).toBeInTheDocument();
    // Templates count from stamping: no origin fields, unlike plans.
    expect(screen.queryByText('Count from')).not.toBeInTheDocument();
  });
});

describe('document expiry', () => {
  it('warns on expired and missing dates alike', async () => {
    // Two days back: a stored day is a UTC date, and one day back can still be
    // today's calendar date late in the evening west of Greenwich.
    const past = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const { rerender } = render(<DocumentExpiry label="Insurance until" expiry={past} />);
    expect(await screen.findByText('Expired')).toBeInTheDocument();

    rerender(<DocumentExpiry label="Insurance until" expiry={null} />);
    expect(await screen.findByText('Not set')).toBeInTheDocument();
  });
});
