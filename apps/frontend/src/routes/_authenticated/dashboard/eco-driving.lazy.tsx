import { createLazyFileRoute } from '@tanstack/react-router';
import EcoDrivingPage from '@/app/dashboard/eco-driving/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/eco-driving')({
  component: EcoDrivingPage,
});
