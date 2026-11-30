import { createLazyFileRoute } from '@tanstack/react-router';
import ProfilePage from '@/app/dashboard/profile/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/profile')({
  component: ProfilePage,
});
