import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { maintenanceApi } from '@/api';
import { Card } from '@/components/ui';
import { useCurrentUser, useDeleteRecord } from '@/hooks';
import { formatCount } from '@/lib/format';
import { canManageRecord } from '@/lib/maintenance';
import { Pressable, Text, View } from '@/tw';
import type { MaintenanceRecord } from '@/types';

/**
 * One journal row: what was done, when, by omission for how much — and, for
 * hands allowed near it, Edit and Delete.
 *
 * Ownership is enforced by the server (403 on somebody else's row), not by
 * hiding precisely: the record payload carries no `createdById` — see
 * `lib/maintenance.ts` — so the phone cannot tell whose row a row is. Delete
 * asks twice on the same button rather than opening a modal: one row, one
 * finger, no new layer.
 */

interface MaintenanceRecordCardProps {
  record: MaintenanceRecord;
  onEdit: (record: MaintenanceRecord) => void;
}

export function MaintenanceRecordCard({ record, onEdit }: MaintenanceRecordCardProps) {
  const { t } = useTranslation();
  const { data: me } = useCurrentUser();
  const { mutate: remove, isPending: isDeleting } = useDeleteRecord();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const manageable = canManageRecord(me ?? undefined, record);

  const handleDelete = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setError(null);
    remove(record.id, {
      onSuccess: () => setConfirming(false),
      onError: (e) =>
        setError(
          (e as { status?: number })?.status === 403
            ? t('maintenance.record.forbidden')
            : t('maintenance.record.couldNotDelete')
        ),
    });
  };

  const handleDownload = async (attachmentId: string) => {
    const attachment = record.attachments.find((a) => a.id === attachmentId);
    if (!attachment) return;
    setDownloadingId(attachmentId);
    setError(null);
    try {
      const result = await maintenanceApi.downloadAttachment(record.id, attachment);
      if (!result.ok) setError(t('maintenance.record.couldNotDownload'));
    } catch {
      setError(t('maintenance.record.couldNotDownload'));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <Card className="mb-3">
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1">
          <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
            {record.name}
          </Text>
          <Text className="mt-0.5 text-footnote text-surface-500 dark:text-surface-400">
            {new Date(record.performedAt).toLocaleDateString()}
            {record.odometerKm != null
              ? ` · ${t('maintenance.km', { value: formatCount(record.odometerKm) })}`
              : ''}
            {record.cost ? ` · ${record.cost} ${record.currency}` : ''}
          </Text>
          {!!record.notes && (
            <Text className="mt-1 text-subhead text-surface-500 dark:text-surface-400">
              {record.notes}
            </Text>
          )}
        </View>
      </View>

      {record.attachments.length > 0 && (
        <View className="mt-2 border-t border-surface-200 pt-2 dark:border-surface-750">
          <Text className="mb-1 text-caption text-surface-500 dark:text-surface-400">
            {t('maintenance.record.attachments')} · {record.attachments.length}
          </Text>
          {record.attachments.map((attachment) => (
            <Pressable
              key={attachment.id}
              className="min-h-[44px] flex-row items-center justify-between py-1 active:opacity-60"
              onPress={() => handleDownload(attachment.id)}
              disabled={downloadingId !== null}
              accessibilityRole="button"
            >
              <Text
                className="flex-1 text-subhead text-primary-600 dark:text-primary-400"
                numberOfLines={1}
              >
                {attachment.fileName}
              </Text>
              <Text className="text-footnote text-surface-500 dark:text-surface-400">
                {downloadingId === attachment.id ? '…' : t('maintenance.record.download')}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {manageable && (
        <View className="mt-2 flex-row gap-2 border-t border-surface-200 pt-2 dark:border-surface-750">
          <Pressable
            className="min-h-[44px] flex-1 items-center justify-center active:opacity-60"
            onPress={() => onEdit(record)}
            accessibilityRole="button"
          >
            <Text className="text-subhead font-semibold text-primary-600 dark:text-primary-400">
              {t('maintenance.record.edit')}
            </Text>
          </Pressable>
          <Pressable
            className="min-h-[44px] flex-1 items-center justify-center active:opacity-60"
            onPress={handleDelete}
            disabled={isDeleting}
            accessibilityRole="button"
          >
            <Text className="text-subhead font-semibold text-danger-600 dark:text-danger-400">
              {confirming ? t('maintenance.record.deleteTitle') : t('maintenance.record.delete')}
            </Text>
          </Pressable>
        </View>
      )}

      {!!error && (
        <Text className="mt-1 text-footnote text-danger-600 dark:text-danger-400">{error}</Text>
      )}
    </Card>
  );
}
