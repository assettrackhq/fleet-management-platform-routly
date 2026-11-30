import { createLazyFileRoute } from '@tanstack/react-router';
import VehicleManagePage from '@/app/dashboard/vehicles/manage/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/vehicles/manage')({
  component: VehicleManagePage,
});
