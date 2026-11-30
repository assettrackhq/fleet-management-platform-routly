import { Toaster } from '@routly/ui';
import { useTheme } from '@/hooks/useTheme';

export function ThemedToaster() {
  const { resolvedTheme } = useTheme();

  return <Toaster theme={resolvedTheme} />;
}
