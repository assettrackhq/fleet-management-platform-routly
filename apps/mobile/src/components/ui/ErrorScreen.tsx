import Ionicons from '@expo/vector-icons/Ionicons';
import type { ErrorBoundaryProps } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { usePalette } from '@/design/usePalette';
import { SafeArea, Text, View } from '@/tw';
import { Button } from './Button';

/**
 * What a crash looks like instead of a white screen.
 *
 * A render error anywhere under a route with no boundary takes the whole app
 * down to blank — no message, no way back, and on a phone no console to find
 * out why. Someone in a yard with a truck to find gets nothing at all.
 *
 * So: say that it broke, offer the one action that usually works, and print
 * the message. The message is shown rather than hidden because the person
 * reading it is a fleet manager who will send a screenshot to support, and a
 * screenshot of "Something went wrong" tells support nothing. The stack stays
 * out — that is for the log, not the screen.
 *
 * `retry` is expo-router's: it remounts the subtree the boundary wraps, which
 * is enough for anything caused by data that has since changed.
 */
export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  const palette = usePalette();

  // Where a crash reporter goes when there is one to send to. Until then this
  // is what reaches a development console and a device log: the message and
  // the stack, never the error object itself, which can carry the very data
  // the reader was looking at when the screen broke.
  console.error('[fatal]', { message: error.message, stack: error.stack });

  return (
    <SafeArea className="flex-1 items-center justify-center bg-surface-100 px-8 dark:bg-surface-950">
      <View className="h-14 w-14 items-center justify-center rounded-float bg-danger-600/10 dark:bg-danger-400/15">
        <Ionicons name="warning-outline" size={28} color={palette.danger} />
      </View>

      <Text className="mt-4 text-title font-semibold text-surface-900 dark:text-surface-100">
        {t('error.title')}
      </Text>
      <Text className="mt-1 text-center text-body text-surface-600 dark:text-surface-400">
        {t('error.body')}
      </Text>

      {error.message ? (
        <Text
          className="mt-4 text-center text-footnote text-surface-500 dark:text-surface-400"
          selectable
          numberOfLines={4}
        >
          {error.message}
        </Text>
      ) : null}

      <Button className="mt-8 w-full" title={t('error.retry')} onPress={retry} />
    </SafeArea>
  );
}
