import { Undo2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, DeleteConfirmModal } from '@/components/ui';

interface BackToMappingProps {
  /** How many sensors the unit's own list has; they are removed. */
  current: number;
  busy: boolean;
  onReset: () => Promise<unknown>;
}

/**
 * Puts a unit with its own list back on the shared tracker mapping (#193).
 * Always confirmed: it removes the list, and it is the only way back —
 * removing the last sensor leaves an own, empty list.
 */
export function BackToMapping({ current, busy, onReset }: BackToMappingProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);

  const reset = async () => {
    try {
      await onReset();
      toast.success(t('unitSensors.reset.done'));
    } catch (error) {
      toast.error(t('unitSensors.failed'), {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setConfirming(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="mt-3 min-h-11"
        disabled={busy}
        onClick={() => setConfirming(true)}
      >
        <Undo2 className="size-4" />
        {t('unitSensors.reset.action')}
      </Button>
      <DeleteConfirmModal
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={reset}
        title={t('unitSensors.reset.title')}
        message={
          current > 0
            ? t('unitSensors.reset.message', { count: current })
            : t('unitSensors.reset.messageEmpty')
        }
        confirmLabel={t('unitSensors.reset.confirm')}
        isLoading={busy}
      />
    </>
  );
}
