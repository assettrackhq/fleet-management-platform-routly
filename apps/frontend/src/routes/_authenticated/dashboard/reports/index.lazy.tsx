import { createLazyFileRoute } from '@tanstack/react-router';
import ReportsPage from '@/app/dashboard/reports/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/reports/')({
  component: ReportsPage,
});
