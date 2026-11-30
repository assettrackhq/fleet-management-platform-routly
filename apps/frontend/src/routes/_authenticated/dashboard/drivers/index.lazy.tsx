import { createLazyFileRoute } from '@tanstack/react-router';
import DriversPage from '@/app/dashboard/drivers/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/drivers/')({
  component: DriversPage,
});
