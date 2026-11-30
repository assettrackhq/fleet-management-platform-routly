// The demo backend this screen fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test/utils';
import { DrivingFilters } from './DrivingFilters';
import type { DrivingSearch } from './drivingSearch';

const day = (offset: number) =>
  new Date(Date.now() + offset * 24 * 3_600_000).toISOString().slice(0, 10);

const search = (patch: Partial<DrivingSearch> = {}): DrivingSearch => ({
  from: day(-30),
  to: day(0),
  tab: 'drivers',
  ...patch,
});

/**
 * The page's one filter card: the shared scope on every tab, and each tab's
 * own fields in the same grid, reported back as URL patches.
 */
describe('DrivingFilters', () => {
  it('asks the ranking to score with the picked criteria only', async () => {
    const onChange = vi.fn();
    render(<DrivingFilters search={search()} onChange={onChange} />, { wrapper: createWrapper() });
    // By text: a role query names every control in the card on each poll,
    // and a click on the label reaches the button around it.
    fireEvent.click(await screen.findByText('All criteria'));
    fireEvent.click(await screen.findByText('Speeding'));
    expect(onChange).toHaveBeenCalledWith({ criteria: 'speeding' });
  });

  it('keeps the violations fields off the ranking tabs', () => {
    render(<DrivingFilters search={search()} onChange={() => {}} />, { wrapper: createWrapper() });
    expect(screen.queryByLabelText('Severity')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Min magnitude')).not.toBeInTheDocument();
  });

  it('reports a severity pick, offered as words', async () => {
    const onChange = vi.fn();
    render(<DrivingFilters search={search({ tab: 'violations' })} onChange={onChange} />, {
      wrapper: createWrapper(),
    });
    fireEvent.keyDown(screen.getByLabelText('Severity'), { key: 'Enter' });
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).queryByRole('option', { name: 'HIGH' })).not.toBeInTheDocument();
    fireEvent.click(within(listbox).getByRole('option', { name: 'High' }));
    expect(onChange).toHaveBeenCalledWith({ severity: 'HIGH' });
  });

  it('reports the minimum magnitude as typed', () => {
    const onChange = vi.fn();
    render(<DrivingFilters search={search({ tab: 'violations' })} onChange={onChange} />, {
      wrapper: createWrapper(),
    });
    fireEvent.change(screen.getByLabelText('Min magnitude'), { target: { value: '2.5' } });
    expect(onChange).toHaveBeenCalledWith({ minValue: '2.5' });
  });

  it('offers every criterion even while one is picked', async () => {
    render(
      <DrivingFilters
        search={search({ tab: 'violations', vcriteria: 'speeding' })}
        onChange={() => {}}
      />,
      { wrapper: createWrapper() }
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Speeding' }));
    expect(await screen.findByRole('button', { name: /Harsh braking/ })).toBeInTheDocument();
  });
});
