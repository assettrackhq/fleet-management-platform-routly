import { createLazyFileRoute } from '@tanstack/react-router';
import MaintenancePage from '@/app/dashboard/maintenance/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/maintenance/')({
  component: MaintenancePage,
});
