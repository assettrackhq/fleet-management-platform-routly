import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { LogoutButton } from './LogoutButton';

export function UserProfile({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className={cn('flex items-center gap-3', className)}>
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  return (
    <div
      className={cn(
        'flex items-center gap-4 p-4 rounded-md bg-card border border-border shadow-soft',
        className
      )}
    >
      <div className="relative">
        {user.picture ? (
          <img
            src={user.picture}
            alt={user.name || t('roles.USER')}
            className="h-12 w-12 rounded-full ring-2 ring-border"
          />
        ) : (
          <div className="h-12 w-12 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-semibold text-lg">
            {(user.name || user.email || 'U')[0].toUpperCase()}
          </div>
        )}
        <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-success border-2 border-card" />
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-medium text-foreground truncate">{user.name || t('roles.USER')}</p>
        {user.email && <p className="text-sm text-muted-foreground truncate">{user.email}</p>}
      </div>

      <LogoutButton />
    </div>
  );
}

export function UserAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const { t } = useTranslation();
  const { user, isAuthenticated, isLoading } = useAuth();

  const sizes = {
    sm: 'h-8 w-8 text-sm',
    md: 'h-10 w-10 text-base',
    lg: 'h-12 w-12 text-lg',
  };

  if (isLoading) {
    return <Skeleton className={cn('rounded-full', sizes[size])} />;
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  if (user.picture) {
    return (
      <img
        src={user.picture}
        alt={user.name || t('roles.USER')}
        className={cn('rounded-full object-cover', sizes[size])}
      />
    );
  }

  return (
    <div
      className={cn(
        'rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium',
        sizes[size]
      )}
    >
      {(user.name || user.email || 'U')[0].toUpperCase()}
    </div>
  );
}
