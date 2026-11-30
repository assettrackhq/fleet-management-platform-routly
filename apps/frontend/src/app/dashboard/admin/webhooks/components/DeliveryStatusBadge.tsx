import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui';
import type { WebhookDeliveryStatus } from '@/lib/api';

type BadgeVariant = ComponentProps<typeof Badge>['variant'];

/** Waiting, delivered, failed this attempt, abandoned after the last retry. */
const STATUS_VARIANT: Record<WebhookDeliveryStatus, BadgeVariant> = {
  PENDING: 'warning',
  DELIVERED: 'success',
  FAILED: 'destructive',
  DEADLETTER: 'destructive',
};

export function DeliveryStatusBadge({ status }: { status: WebhookDeliveryStatus }) {
  const { t } = useTranslation();
  return (
    <Badge variant={STATUS_VARIANT[status] ?? 'secondary'}>
      {/* An unknown value from the API reads as itself rather than as a missing key. */}
      {t(`admin.deliveryStatus.${status}` as 'admin.deliveryStatus.PENDING', {
        defaultValue: status,
      })}
    </Badge>
  );
}
