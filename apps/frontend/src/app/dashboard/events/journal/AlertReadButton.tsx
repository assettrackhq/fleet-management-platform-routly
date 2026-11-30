import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { useUpdateAlertStatus } from '@/hooks';
import { journalKeys } from '@/lib/queryKeys';

/** A new alert is read from its panel, as it was from the vehicle's old journal. */
export function AlertReadButton({ alertId }: { alertId: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const update = useUpdateAlertStatus();

  return (
    <Button
      variant="outline"
      size="sm"
      className="min-h-11 sm:min-h-9"
      disabled={update.isPending}
      onClick={() =>
        update.mutate(
          { id: alertId, status: 'ACKNOWLEDGED' },
          {
            onSuccess: () => queryClient.invalidateQueries({ queryKey: journalKeys.all }),
            onError: () => toast.error(t('vehiclePage.alerts.readFailed')),
          }
        )
      }
    >
      <Check className="size-4" />
      {t('vehiclePage.alerts.markRead')}
    </Button>
  );
}
