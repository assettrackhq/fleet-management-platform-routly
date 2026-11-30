import { Card, Pagination, SearchField } from '@routly/ui';
import { Users } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/shared';
import { useUsers } from '@/hooks/useUsers';
import { pageSummary } from '@/lib/pageSummary';
import { InviteUserDialog } from './InviteUserDialog';
import { UsersTable } from './UsersTable';

export function UsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading, error } = useUsers({
    page,
    limit: 20,
    search: search || undefined,
  });

  if (isLoading) {
    return <LoadingState />;
  }

  if (error) {
    return <ErrorState title="Error loading users" message={error.message} />;
  }

  const users = data?.data || [];
  const pagination = data?.pagination;

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Users"
        description="Manage users across all organizations"
        actions={<InviteUserDialog />}
      />

      <div className="flex gap-4">
        <SearchField
          placeholder="Search users..."
          value={search}
          onValueChange={handleSearch}
          clearLabel="Clear search"
          containerClassName="flex-1 max-w-sm"
        />
      </div>

      {users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No users yet"
          description={
            search
              ? 'No users match your search criteria.'
              : 'Users will appear here once they sign up through organizations.'
          }
        />
      ) : (
        <Card>
          <UsersTable users={users} />
          {pagination && (
            <Pagination
              page={page}
              totalPages={pagination.totalPages}
              summary={pageSummary(pagination, 'users')}
              previousLabel="Previous"
              nextLabel="Next"
              onPageChange={setPage}
              className="border-t px-4"
            />
          )}
        </Card>
      )}
    </>
  );
}
