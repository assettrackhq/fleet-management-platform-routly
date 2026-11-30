import { createLazyFileRoute } from '@tanstack/react-router';
import GeofencesPage from '@/app/dashboard/geofences/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/geofences/')({
  component: GeofencesPage,
});
