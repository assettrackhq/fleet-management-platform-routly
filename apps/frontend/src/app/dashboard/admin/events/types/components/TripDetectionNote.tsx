import { Link } from '@tanstack/react-router';
import { Settings2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { buttonVariants } from '@/components/ui';
import { cn } from '@/lib/utils';

/**
 * Trip is a system event type (#115) with nothing to configure here: a trip is
 * cut by detection settings, not by a rule. The link leads to where those
 * live; a group or a unit changes them in its own properties.
 */
export function TripDetectionNote() {
  const { t } = useTranslation();
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
      <span>
        <span className="font-medium text-foreground">{t('tripDetection.eventSetup.name')}</span>
        {' — '}
        {t('tripDetection.eventSetup.description')}
      </span>
      <Link
        to="/dashboard/settings"
        search={{ tab: 'trips' }}
        className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'min-h-11')}
      >
        <Settings2 className="size-4" />
        {t('tripDetection.eventSetup.where')}
      </Link>
    </div>
  );
}
