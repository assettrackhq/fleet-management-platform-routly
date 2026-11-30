import { createRootRoute, Outlet } from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ThemedToaster } from '@/components/ui/ThemedToaster';
import { demoMocks } from '@/lib/demoMocks';

/**
 * Says so when the demo mounted without its mock data.
 *
 * It lives here rather than in `main.tsx` because a toast fired before the
 * toaster mounts is dropped — sonner replays nothing to a subscriber that
 * arrives late. An effect under the same root runs after it, every time.
 * It does not expire: the alternative to reading it is a screen full of
 * failed requests with no stated cause.
 */
function DemoMockNotice() {
  const { t } = useTranslation();

  useEffect(() => {
    if (!demoMocks.hasFailed) return;
    toast.error(t('common.demoMocksFailed'), { duration: Number.POSITIVE_INFINITY });
  }, [t]);

  return null;
}

export const Route = createRootRoute({
  component: () => (
    <>
      <Outlet />
      <ThemedToaster />
      <DemoMockNotice />
      {import.meta.env.DEV && <TanStackRouterDevtools />}
    </>
  ),
});
