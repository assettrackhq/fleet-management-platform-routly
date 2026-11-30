import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui';
import { Pressable, Text, View } from '@/tw';
import { FieldLabel } from './LogWorkFields';

/**
 * The photos still waiting to go up. A photo leaves this list once it has
 * landed on the record, so what is shown is exactly what a retry will send.
 */

interface LogWorkPhotosProps {
  queue: string[];
  onAdd: () => void;
  onRemove: (uri: string) => void;
  disabled: boolean;
}

export function LogWorkPhotos({ queue, onAdd, onRemove, disabled }: LogWorkPhotosProps) {
  const { t } = useTranslation();
  return (
    <Card className="mb-4">
      <FieldLabel>{t('maintenance.form.photo')}</FieldLabel>
      <Text className="mb-3 text-subhead text-surface-500 dark:text-surface-400">
        {t('maintenance.form.photoHint')}
      </Text>
      {queue.map((uri) => (
        <View
          key={uri}
          className="mb-2 flex-row items-center justify-between rounded-card bg-surface-100 px-4 py-3 dark:bg-surface-800"
        >
          <Text
            className="flex-1 text-footnote text-surface-500 dark:text-surface-400"
            numberOfLines={1}
          >
            {uri.split('/').pop()}
          </Text>
          <Pressable
            className="min-h-[44px] min-w-[44px] items-center justify-center"
            onPress={() => onRemove(uri)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={t('maintenance.form.removePhoto')}
          >
            <Text className="text-callout font-semibold text-danger-600 dark:text-danger-400">
              ×
            </Text>
          </Pressable>
        </View>
      ))}
      <Pressable
        className="min-h-[44px] items-center justify-center rounded-full bg-surface-100 active:opacity-60 dark:bg-surface-800"
        onPress={onAdd}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
      >
        <Text className="text-callout font-semibold text-surface-500 dark:text-surface-400">
          {t('maintenance.form.takePhoto')}
        </Text>
      </Pressable>
    </Card>
  );
}
