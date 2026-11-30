import { Stack } from 'expo-router';
import { stackScreenOptions } from '@/design/stack';
import { useTheme } from '@/providers';

/**
 * A crash in one tab stays in that tab: the bar and the other three keep
 * working. The root layout exports this too, for anything thrown above here.
 */
export { ErrorScreen as ErrorBoundary } from '@/components/ui';

export default function InsightsLayout() {
  const { isDark } = useTheme();
  return <Stack screenOptions={stackScreenOptions(isDark)} />;
}
