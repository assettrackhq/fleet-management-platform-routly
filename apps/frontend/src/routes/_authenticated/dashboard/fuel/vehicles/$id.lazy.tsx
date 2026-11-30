import { createLazyFileRoute } from '@tanstack/react-router';
import FuelVehicleDetailPage from '@/app/dashboard/fuel/vehicles/[id]/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/fuel/vehicles/$id')({
  component: FuelVehicleDetailPage,
});
