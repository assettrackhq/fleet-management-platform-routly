import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { canSignOut } from '@/lib/authMode';
import { cn } from '@/lib/utils';
import { useSignOut } from './useSignOut';

export function LogoutButton({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { isLoading } = useAuth();
  const signOut = useSignOut();

  if (!canSignOut) return null;

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={signOut}
      disabled={isLoading}
      className={cn('text-muted-foreground hover:text-foreground', className)}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-4 w-4 mr-2"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </svg>
      {t('common.signOut')}
    </Button>
  );
}
