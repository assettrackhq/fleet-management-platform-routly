import { createLazyFileRoute } from '@tanstack/react-router';
import DriverDetailPage from '@/app/dashboard/drivers/[id]/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/drivers/$id')({
  component: DriverDetailPage,
});
