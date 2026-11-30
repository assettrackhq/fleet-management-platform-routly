import { createLazyFileRoute } from '@tanstack/react-router';
import AlertsPage from '@/app/dashboard/alerts/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/alerts')({
  component: AlertsPage,
});
