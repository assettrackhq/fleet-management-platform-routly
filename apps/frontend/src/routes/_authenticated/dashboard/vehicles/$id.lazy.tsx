import { createLazyFileRoute } from '@tanstack/react-router';
import VehicleDetailPage from '@/app/dashboard/vehicles/[id]/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/vehicles/$id')({
  component: VehicleDetailPage,
});
