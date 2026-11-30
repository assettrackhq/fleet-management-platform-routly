import { LoadingState } from '@routly/ui';
import { Plus, RefreshCw, Users } from 'lucide-react';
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
  SearchInput,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { DriverModal, DriversTable } from './components';
import { useDriversPage } from './hooks';

export default function DriversPage() {
  const { t } = useTranslation();
  const {
    search,
    setSearch,
    page,
    setPage,
    debouncedSearch,
    driversData,
    isLoading,
    isFetching,
    hasFailed,
    refetch,
    editingDriver,
    isFormOpen,
    deleting,
    isSubmitting,
    isDeleting,
    openCreate,
    openEdit,
    askDelete,
    cancelDelete,
    closeForm,
    submit,
    remove,
  } = useDriversPage();

  const drivers = driversData?.data ?? [];
  const totalPages = driversData?.pagination?.totalPages ?? 1;
  const total = driversData?.pagination?.total ?? 0;

  const hasRows = drivers.length > 0 && !hasFailed;

  return (
    <PageShell>
      <PageBody fill>
        <PageHeader
          title={t('drivers.title')}
          description={hasFailed ? undefined : t('common.totalCount', { count: total })}
          actions={
            <>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => refetch()}
                aria-label={t('drivers.refresh')}
              >
                <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
              </Button>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />
                {t('drivers.add')}
              </Button>
            </>
          }
        />

        <div>
          <div className="relative max-w-md">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder={t('drivers.search')}
            />
          </div>
        </div>

        {/* Grows into the page and scrolls its own rows only when it HAS rows:
            a loading note or an empty state stretched to the fold is a lot of
            border around one sentence. `PageBody fill` and this pair of
            classes are two halves of one thing — see PageShell. */}
        <Card className={cn('gap-0', hasRows && 'overflow-hidden md:flex md:min-h-0 md:flex-1')}>
          {isLoading && !driversData ? (
            <LoadingState label={t('drivers.loading')} className="min-h-40" />
          ) : hasFailed ? (
            <ListError onRetry={() => refetch()} />
          ) : drivers.length === 0 && !debouncedSearch ? (
            <EmptyState
              icon={Users}
              title={t('drivers.emptyTitle')}
              description={t('drivers.emptyHint')}
              action={
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  {t('drivers.add')}
                </Button>
              }
              className="border-0"
            />
          ) : (
            <DriversTable drivers={drivers} onEdit={openEdit} onDelete={askDelete} />
          )}
        </Card>

        {/* The shared pager. This was a fourth hand-written copy, and like the
            others it printed its summary in English between two translated
            buttons. */}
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

      <DriverModal
        isOpen={isFormOpen}
        onClose={closeForm}
        driver={editingDriver}
        onSubmit={submit}
        isLoading={isSubmitting}
      />

      <DeleteConfirmModal
        isOpen={!!deleting}
        onClose={cancelDelete}
        onConfirm={remove}
        title={t('drivers.deactivateTitle')}
        message={t('drivers.deactivateMessage', { name: deleting?.name })}
        confirmLabel={t('common.deactivate')}
        isLoading={isDeleting}
      />
    </PageShell>
  );
}
