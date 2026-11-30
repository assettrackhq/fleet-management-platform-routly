import { createLazyFileRoute } from '@tanstack/react-router';
import WebhooksPage from '@/app/dashboard/admin/webhooks/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/admin/webhooks')({
  component: WebhooksPage,
});
