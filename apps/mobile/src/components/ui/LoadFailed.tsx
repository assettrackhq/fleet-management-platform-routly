import { useTranslation } from 'react-i18next';
import { Text } from '@/tw';
import { Button } from './Button';
import { Card } from './Card';

/**
 * A section whose data did not arrive, said so, with the one action that
 * helps. A failed load is its own state: offline, an empty list reads as
 * "nothing overdue", which is the one thing the reader must not be told.
 *
 * `ErrorScreen` is the whole-screen version for a render crash; this sits in
 * place of one card and leaves the header and the rest of the page alone.
 */

/**
 * Whether a query has nothing to show and is not about to: it failed, or it
 * is paused because the phone is offline. A paused query is neither loading
 * nor in error, so checking `isError` alone still read offline as empty.
 */
export function didLoadFail(query: { data?: unknown; isError: boolean; isPaused: boolean }) {
  return !query.data && (query.isError || query.isPaused);
}

interface LoadFailedProps {
  message: string;
  onRetry: () => void;
}

export function LoadFailed({ message, onRetry }: LoadFailedProps) {
  const { t } = useTranslation();
  return (
    <Card className="mb-4 items-center py-6">
      <Text className="text-center text-callout text-danger-600 dark:text-danger-400">
        {message}
      </Text>
      <Button className="mt-3" variant="secondary" title={t('error.retry')} onPress={onRetry} />
    </Card>
  );
}
