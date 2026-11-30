import { useTranslation } from 'react-i18next';
import {
  useCreateDriver,
  useCrudPage,
  useDeleteDriver,
  useDriver,
  useDrivers,
  useListQuery,
  useUpdateDriver,
} from '@/hooks';
import type { DriverInput, DriverResponse } from '@/lib/api/drivers';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import { loadFailed } from '@/lib/loadFailed';

const DEFAULTS = { search: '', page: 1 };

export function useDriversPage() {
  const { t } = useTranslation();
  const pageSize = DEFAULT_PAGE_SIZE;
  // Search and page come from the URL; what the operator is doing to a row
  // does not. See `lib/urlState.ts` for where that line is drawn.
  const { filters, searchDraft, setSearchDraft, setPage } = useListQuery(DEFAULTS);

  const crud = useCrudPage<DriverResponse>();

  const query = useDrivers({
    page: filters.page,
    limit: pageSize,
    search: filters.search || undefined,
    isActive: true,
  });
  const { data: driversData, isLoading, isFetching, refetch } = query;

  const { data: editingDriver } = useDriver(crud.editing?.id);

  const createMutation = useCreateDriver();
  const updateMutation = useUpdateDriver();
  const deleteMutation = useDeleteDriver();

  const submit = (formData: DriverInput) =>
    crud.save(
      (driver) =>
        driver
          ? updateMutation.mutateAsync({ id: driver.id, data: formData })
          : createMutation.mutateAsync(formData),
      crud.editing
        ? { success: t('drivers.updated'), failure: t('drivers.updateFailed') }
        : { success: t('drivers.created'), failure: t('drivers.createFailed') }
    );

  const remove = () =>
    crud.confirmDelete((driver) => deleteMutation.mutateAsync(driver.id), {
      success: t('drivers.deactivated'),
      failure: t('drivers.deactivateFailed'),
    });

  return {
    search: searchDraft,
    setSearch: setSearchDraft,
    page: filters.page,
    setPage,
    debouncedSearch: filters.search,
    driversData,
    isLoading,
    isFetching,
    hasFailed: loadFailed(query),
    refetch,
    ...crud,
    editingDriver,
    submit,
    remove,
    isSubmitting: createMutation.isPending || updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
