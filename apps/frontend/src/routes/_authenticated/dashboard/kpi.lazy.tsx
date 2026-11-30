import { createLazyFileRoute } from '@tanstack/react-router';
import KpiPage from '@/app/dashboard/kpi/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/kpi')({
  component: KpiPage,
});
