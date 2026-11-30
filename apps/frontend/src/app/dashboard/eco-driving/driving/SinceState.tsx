import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState } from '@/components/ui';
import { formatDateTime } from '@/lib/locale';

function sinceLabel(since: string): string {
  return formatDateTime(new Date(since), { dateStyle: 'medium' });
}

/** The whole period is before `since`: nothing has been collected yet. */
export function CollectingState({ since }: { since: string }) {
  const { t } = useTranslation();
  return (
    <Card className="gap-0">
      <EmptyState
        title={t('driving.collecting', { date: sinceLabel(since) })}
        description={t('driving.collectingHint')}
      />
    </Card>
  );
}

/** The period starts before `since`: the data below covers `since` onwards. */
export function SinceNotice({ since }: { since: string }) {
  const { t } = useTranslation();
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-md border border-border bg-info/12 px-3 py-2 text-sm text-foreground"
    >
      <Info className="h-4 w-4 shrink-0 text-info" aria-hidden />
      {t('driving.collectingPartial', { date: sinceLabel(since) })}
    </p>
  );
}
