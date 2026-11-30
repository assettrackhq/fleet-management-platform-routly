import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { UserProfile } from '@/components/auth/UserProfile';
import { buttonVariants, Logo } from '@/components/ui';
import { cn } from '@/lib/utils';

export function AuthenticatedView() {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <header className="flex items-center justify-between mb-12">
          <div className="flex items-center gap-3">
            <Logo size="lg" className="shadow-soft" />
            <span className="text-xl font-bold text-foreground">{t('common.brand')}</span>
          </div>
        </header>

        <main className="max-w-2xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2">{t('common.welcomeBack')}</h1>
            <p className="text-muted-foreground">{t('common.fleetReady')}</p>
          </div>

          <UserProfile className="mb-8" />

          <Link to="/dashboard" className={cn(buttonVariants({ size: 'lg' }), 'w-full')}>
            {t('common.goToDashboard')}
          </Link>
        </main>
      </div>
    </div>
  );
}
