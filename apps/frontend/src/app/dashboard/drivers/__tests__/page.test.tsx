import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { renderWithRouter } from '@/test/renderWithRouter';
import DriversPage from '../page';

const page = vi.hoisted(() => ({
  search: '',
  setSearch: vi.fn(),
  page: 1,
  setPage: vi.fn(),
  debouncedSearch: '',
  driversData: undefined as { data: unknown[] } | undefined,
  isLoading: false,
  isFetching: false,
  hasFailed: false,
  refetch: vi.fn(),
  editingDriver: undefined,
  isFormOpen: false,
  deleting: null,
  openCreate: vi.fn(),
}));

vi.mock('../hooks', () => ({ useDriversPage: () => page }));
vi.mock('../components', () => ({ DriverModal: () => null, DriversTable: () => <p>rows</p> }));

describe('DriversPage', () => {
  beforeEach(() => {
    page.hasFailed = false;
    page.driversData = undefined;
    page.refetch.mockClear();
  });

  it('shows a failed request as a failure with a retry, not as an empty list', async () => {
    page.hasFailed = true;
    renderWithRouter(<DriversPage />);

    expect(await screen.findByText(i18n.t('common.error'))).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('drivers.emptyTitle'))).not.toBeInTheDocument();
    expect(screen.queryByText(i18n.t('common.totalCount', { count: 0 }))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: i18n.t('fleet.tryAgain') }));
    expect(page.refetch).toHaveBeenCalledTimes(1);
  });

  it('still says there are no drivers when the answer is an empty list', async () => {
    page.driversData = { data: [] };
    renderWithRouter(<DriversPage />);

    expect(await screen.findByText(i18n.t('drivers.emptyTitle'))).toBeInTheDocument();
    expect(screen.queryByText(i18n.t('common.error'))).not.toBeInTheDocument();
  });
});
