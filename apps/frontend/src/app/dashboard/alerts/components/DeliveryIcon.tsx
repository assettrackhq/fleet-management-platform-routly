import { Bell, Mail, Smartphone, Webhook } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AlertDelivery } from '@/lib/api';
import { cn } from '@/lib/utils';

const CHANNEL_ICON = { IN_APP: Bell, EMAIL: Mail, WEBHOOK: Webhook, PUSH: Smartphone } as const;

export function DeliveryIcon({ delivery }: { delivery: AlertDelivery }) {
  const { t } = useTranslation();
  const Icon = CHANNEL_ICON[delivery.channel];

  const tone =
    delivery.status === 'SENT'
      ? 'text-success'
      : delivery.status === 'FAILED'
        ? 'text-error'
        : 'text-muted-foreground';

  const label = [
    t(`alerts.channel.${delivery.channel}` as 'alerts.channel.IN_APP'),
    t(`alerts.delivery.${delivery.status}` as 'alerts.delivery.SENT'),
    delivery.error,
  ]
    .filter(Boolean)
    .join(' — ');

  return (
    <span title={label} className="inline-flex">
      <Icon className={cn('size-4', tone)} aria-label={label} />
    </span>
  );
}
