import { Link } from '@tanstack/react-router';
import { Compass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState } from '@/components/ui';

/** An address no route answers to, with the way back. */
export function NotFoundState({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon={Compass}
      title={t('common.pageNotFound')}
      description={t('common.pageNotFoundHint')}
      action={
        <Button asChild>
          <Link to="/dashboard">{t('common.goToDashboard')}</Link>
        </Button>
      }
      className={className}
    />
  );
}
