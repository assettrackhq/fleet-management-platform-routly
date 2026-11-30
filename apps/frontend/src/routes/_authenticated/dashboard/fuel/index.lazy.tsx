import { createLazyFileRoute } from '@tanstack/react-router';
import FuelPage from '@/app/dashboard/fuel/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/fuel/')({
  component: FuelPage,
});
