import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TripBulkBar } from '../TripBulkBar';

const classify = vi.fn();
const exportSel = vi.fn();

vi.mock('@/hooks', () => ({
  useBulkClassifyTrips: () => ({ mutateAsync: classify, isPending: false }),
  useExportTrips: () => ({ mutateAsync: exportSel, isPending: false }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const range = { from: '2026-10-01T00:00:00.000Z', to: '2026-10-08T00:00:00.000Z' };

function renderBar(ids: string[], hasRange = true) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TripBulkBar
        selectedIds={ids}
        onClear={vi.fn()}
        range={hasRange ? range : null}
        exportFilters={{}}
      />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  classify.mockReset();
  exportSel.mockReset();
});

/**
 * Checked rows do two things: one type for all of them, or an export of
 * exactly them. Past a hundred the classify endpoint cannot take the call,
 * so the button says so instead of sending it.
 */
describe('TripBulkBar', () => {
  it('renders nothing with no selection', () => {
    const { container } = renderBar([]);
    expect(container).toBeEmptyDOMElement();
  });

  it('classifies the checked rows', async () => {
    renderBar(['t1', 't2']);
    fireEvent.click(screen.getByRole('button', { name: 'common.apply' }));

    expect(classify).toHaveBeenCalledWith({ tripIds: ['t1', 't2'], tripType: 'BUSINESS' });
  });

  it('refuses past the endpoint cap instead of failing whole', () => {
    renderBar(Array.from({ length: 101 }, (_, i) => `t${i}`));

    expect(screen.getByRole('button', { name: 'common.apply' })).toBeDisabled();
    expect(classify).not.toHaveBeenCalled();
  });

  it('exports exactly the checked rows inside the range', async () => {
    renderBar(['t1']);
    fireEvent.click(screen.getByRole('button', { name: 'trips.exportSelection' }));

    expect(exportSel).toHaveBeenCalledWith(
      expect.objectContaining({ tripIds: ['t1'], format: 'csv' })
    );
  });

  it('holds the export without a range', () => {
    renderBar(['t1'], false);

    expect(screen.getByRole('button', { name: 'trips.exportSelection' })).toBeDisabled();
  });

  it('holds the export past the endpoint cap rather than dropping rows', () => {
    // The route takes 1000 ids; it used to truncate a longer selection and
    // answer 200, so a 1500-row export read as complete.
    renderBar(Array.from({ length: 1001 }, (_, index) => `t${index}`));

    expect(screen.getByRole('button', { name: 'trips.exportSelection' })).toBeDisabled();
    expect(exportSel).not.toHaveBeenCalled();
  });
});
