import type { GeofenceCategory } from '@routly/shared';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useCreateGeofence,
  useCrudPage,
  useDeleteGeofence,
  useGeofence,
  useGeofenceGroups,
  useGeofences,
  useListQuery,
  useUpdateGeofence,
} from '@/hooks';
import type { GeofenceInput, GeofenceResponse } from '@/lib/api/geofences';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import { loadFailed } from '@/lib/loadFailed';

const DEFAULTS = { search: '', category: '', group: '', page: 1 };

export function useGeofencesPage() {
  const { t } = useTranslation();
  const pageSize = DEFAULT_PAGE_SIZE;
  const { filters, searchDraft, setSearchDraft, setFilters, setPage } = useListQuery(DEFAULTS);

  const crud = useCrudPage<GeofenceResponse>();

  const setSelectedCategory = useCallback(
    (category: GeofenceCategory | '') => setFilters({ category }),
    [setFilters]
  );
  const setSelectedGroup = useCallback((group: string) => setFilters({ group }), [setFilters]);

  const query = useGeofences({
    page: filters.page,
    limit: pageSize,
    search: filters.search || undefined,
    category: (filters.category as GeofenceCategory) || undefined,
    groupId: filters.group || undefined,
    isActive: true,
  });
  const { data: geofencesData, isLoading, isFetching, refetch } = query;

  const { data: groupsData } = useGeofenceGroups();
  const groups = groupsData?.data ?? [];

  const { data: editingGeofence } = useGeofence(crud.editing?.id);

  const createMutation = useCreateGeofence();
  const updateMutation = useUpdateGeofence();
  const deleteMutation = useDeleteGeofence();

  const submit = (formData: GeofenceInput) =>
    crud.save(
      (geofence) =>
        geofence
          ? updateMutation.mutateAsync({ id: geofence.id, data: formData })
          : createMutation.mutateAsync(formData),
      crud.editing
        ? { success: t('geofences.updated'), failure: t('geofences.updateFailed') }
        : { success: t('geofences.created'), failure: t('geofences.createFailed') }
    );

  const remove = () =>
    crud.confirmDelete((geofence) => deleteMutation.mutateAsync(geofence.id), {
      success: t('geofences.deleted'),
      failure: t('geofences.deleteFailed'),
    });

  return {
    search: searchDraft,
    setSearch: setSearchDraft,
    selectedCategory: filters.category as GeofenceCategory | '',
    setSelectedCategory,
    selectedGroup: filters.group,
    setSelectedGroup,
    page: filters.page,
    setPage,
    debouncedSearch: filters.search,
    geofencesData,
    isLoading,
    isFetching,
    hasFailed: loadFailed(query),
    refetch,
    groups,
    ...crud,
    editingGeofence,
    submit,
    remove,
    isSubmitting: createMutation.isPending || updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
