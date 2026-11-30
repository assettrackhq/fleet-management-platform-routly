import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { type AlertAction, useBulkAlertStatus, useUpdateAlertStatus } from '@/hooks';

interface Selection {
  ids: string[];
  clear: () => void;
}

/** Acknowledge and resolve, for one row and for the ticked ones. */
export function useAlertActions(selection: Selection) {
  const { t } = useTranslation();
  const updateStatus = useUpdateAlertStatus();
  const bulk = useBulkAlertStatus();

  const done = (next: AlertAction) =>
    next === 'ACKNOWLEDGED' ? t('alerts.acknowledged') : t('alerts.resolved');

  const change = async (id: string, next: AlertAction) => {
    try {
      await updateStatus.mutateAsync({ id, status: next });
      toast.success(done(next));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('common.operationFailed'));
    }
  };

  const changeSelected = async (next: AlertAction) => {
    const ids = selection.ids;
    const { failed } = await bulk.mutateAsync({ ids, status: next });
    // Reported rather than thrown: a fan-out where three of forty failed is
    // neither a success nor an error, and saying which it was is the point.
    if (failed) {
      // The ticks stay, so what did not go through can be sent again; it was
      // cleared before the request, and a failure lost the whole selection.
      toast.error(t('alerts.bulkPartial', { failed, count: ids.length }));
      return;
    }
    selection.clear();
    toast.success(done(next));
  };

  return {
    change,
    changeSelected,
    isBulkPending: bulk.isPending,
    isBusy: updateStatus.isPending || bulk.isPending,
  };
}
