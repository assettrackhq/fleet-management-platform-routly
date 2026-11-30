import { createFileRoute, redirect } from '@tanstack/react-router';
import Home from '@/app/page';

export const Route = createFileRoute('/')({
  // The public demo is always authenticated (mocked session), so skip the
  // landing/login wall and drop visitors straight into the dashboard.
  beforeLoad: () => {
    if (import.meta.env.VITE_DEMO === 'true') {
      throw redirect({ to: '/dashboard' });
    }
  },
  component: Home,
});
