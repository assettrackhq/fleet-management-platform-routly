import { createLazyFileRoute } from '@tanstack/react-router';
import GeofenceCardPage from '@/app/dashboard/geofences/[id]/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/geofences/$id')({
  component: GeofenceCardPage,
});
