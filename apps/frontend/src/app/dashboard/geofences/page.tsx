import { LoadingState } from '@routly/ui';
import { MapPin, Plus, RefreshCw, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListError, Pagination } from '@/app/dashboard/components';
import {
  Button,
  Card,
  DeleteConfirmModal,
  EmptyState,
  PageBody,
  PageHeader,
  PageShell,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { GeofenceFilters, GeofenceModal, GeofencesTable } from './components';
import { useGeofencesPage } from './hooks';

export default function GeofencesPage() {
  const { t } = useTranslation();
  const {
    search,
    setSearch,
    selectedCategory,
    setSelectedCategory,
    selectedGroup,
    setSelectedGroup,
    page,
    setPage,
    debouncedSearch,
    geofencesData,
    isLoading,
    isFetching,
    hasFailed,
    refetch,
    groups,
    editingGeofence,
    isFormOpen,
    deleting,
    isSubmitting,
    isDeleting,
    openCreate,
    openEdit,
    askDelete,
    cancelDelete,
    submit,
    remove,
    closeForm,
  } = useGeofencesPage();

  const geofences = geofencesData?.data ?? [];
  const totalPages = geofencesData?.pagination?.totalPages ?? 1;
  const total = geofencesData?.pagination?.total ?? 0;

  const hasRows = geofences.length > 0 && !hasFailed;
  return (
    <PageShell>
      <PageBody fill>
        <PageHeader
          title={t('geofences.title')}
          description={hasFailed ? undefined : t('common.totalCount', { count: total })}
          actions={
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => refetch()}
                aria-label={t('geofences.refresh')}
              >
                <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
              </Button>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                {t('geofences.add')}
              </Button>
            </>
          }
        />

        <GeofenceFilters
          search={search}
          onSearchChange={setSearch}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          selectedGroup={selectedGroup}
          onGroupChange={setSelectedGroup}
          groups={groups}
        />

        {/* Grows and scrolls only when it has rows — an empty state stretched
            to the fold is a lot of border around one sentence. `PageBody fill`
            is the other half of this; see PageShell. */}
        <Card className={cn('gap-0', hasRows && 'overflow-hidden md:flex md:min-h-0 md:flex-1')}>
          {isLoading && !geofencesData ? (
            <LoadingState label={t('geofences.loading')} className="min-h-40" />
          ) : hasFailed ? (
            <ListError onRetry={() => refetch()} />
          ) : geofences.length === 0 && !debouncedSearch && !selectedCategory && !selectedGroup ? (
            <EmptyState
              icon={MapPin}
              title={t('geofences.emptyTitle')}
              description={t('geofences.emptyHint')}
              action={
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  {t('geofences.add')}
                </Button>
              }
              className="border-0"
            />
          ) : geofences.length === 0 ? (
            <EmptyState icon={Search} title={t('geofences.noMatches')} className="py-8" />
          ) : (
            <GeofencesTable geofences={geofences} onEdit={openEdit} onDelete={askDelete} />
          )}
        </Card>

        {totalPages > 1 && !hasFailed && (
          <Pagination
            page={page}
            totalPages={totalPages}
            totalFiltered={total}
            isLoading={isLoading}
            onPageChange={setPage}
          />
        )}
      </PageBody>

      <GeofenceModal
        isOpen={isFormOpen}
        onClose={closeForm}
        geofence={editingGeofence}
        onSubmit={submit}
        isLoading={isSubmitting}
      />

      <DeleteConfirmModal
        isOpen={!!deleting}
        onClose={cancelDelete}
        onConfirm={remove}
        title={t('geofences.deleteTitle')}
        message={t('common.deleteConfirm', { name: deleting?.name })}
        confirmLabel={t('common.delete')}
        isLoading={isDeleting}
      />
    </PageShell>
  );
}
