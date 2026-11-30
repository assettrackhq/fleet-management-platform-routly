import { createLazyFileRoute } from '@tanstack/react-router';
import DashboardPage from '@/app/dashboard/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/')({
  component: DashboardPage,
});
