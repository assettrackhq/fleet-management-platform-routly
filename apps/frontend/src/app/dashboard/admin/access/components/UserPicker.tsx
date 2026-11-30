import { User as UserIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, SearchInput } from '@/components/ui';
import { useAdminUsers } from '@/hooks';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import type { GrantEligibleUser } from '@/lib/api';
import { cn } from '@/lib/utils';

interface UserPickerProps {
  selectedUserId: string | null;
  onSelect: (user: GrantEligibleUser) => void;
}

/** Searchable list of org USER-role accounts (grants only apply to USERs). */
export function UserPicker({ selectedUserId, onSelect }: UserPickerProps) {
  const { t } = useTranslation();
  const { value: search, setValue: setSearch, debounced } = useDebouncedSearch();

  const { data, isLoading, isError } = useAdminUsers();

  const users = useMemo(() => {
    const all = data ?? [];
    const q = debounced.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (u) => (u.name ?? '').toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [data, debounced]);

  return (
    <Card className="p-4 space-y-3 gap-0">
      <h3 className="text-sm font-semibold text-foreground">{t('admin.users')}</h3>
      <div className="relative">
        <SearchInput
          value={search}
          onValueChange={setSearch}
          placeholder={t('admin.searchUsers')}
        />
      </div>

      <div className="max-h-[60vh] overflow-auto -mx-1">
        {isLoading && (
          <p className="px-3 py-2 text-sm text-muted-foreground">{t('common.loading')}</p>
        )}
        {isError && <p className="px-3 py-2 text-sm text-error">{t('admin.usersLoadFailed')}</p>}
        {!isLoading && !isError && users.length === 0 && (
          <p className="px-3 py-2 text-sm text-muted-foreground">{t('admin.noUsers')}</p>
        )}
        {users.map((user) => (
          <button
            type="button"
            key={user.id}
            onClick={() => onSelect(user)}
            className={cn(
              'w-full flex items-center gap-3 px-3 py-2 rounded-md text-left transition-colors',
              selectedUserId === user.id ? 'bg-secondary' : 'hover:bg-secondary/50'
            )}
          >
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground wrap-anywhere">
                {user.name ?? user.email}
              </p>
              <p className="text-xs text-muted-foreground wrap-anywhere">{user.email}</p>
            </div>
          </button>
        ))}
      </div>
    </Card>
  );
}
