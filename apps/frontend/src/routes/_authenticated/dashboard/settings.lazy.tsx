import { createLazyFileRoute } from '@tanstack/react-router';
import SettingsPage from '@/app/dashboard/settings/page';

export const Route = createLazyFileRoute('/_authenticated/dashboard/settings')({
  component: SettingsPage,
});
