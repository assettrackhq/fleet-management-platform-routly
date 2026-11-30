import { LayoutTemplate } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, DeleteConfirmModal } from '@/components/ui';
import type { DeviceType } from '@/lib/api';

interface ApplyTemplateProps {
  deviceType: DeviceType;
  /** How many sensors the unit has now; they are replaced. */
  current: number;
  busy: boolean;
  onApply: (deviceTypeId: string) => Promise<unknown>;
}

/**
 * The unit's device type's sensor template, applied in one step. The sensors
 * it creates are the unit's own: editing them leaves the template alone.
 */
export function ApplyTemplate({ deviceType, current, busy, onApply }: ApplyTemplateProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const name = `${deviceType.vendor} ${deviceType.model}`;

  const apply = async () => {
    try {
      await onApply(deviceType.id);
      toast.success(t('unitSensors.template.applied'));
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
        onClick={() => (current > 0 ? setConfirming(true) : void apply())}
      >
        <LayoutTemplate className="size-4" />
        {t('unitSensors.template.apply', { type: name })}
      </Button>
      <DeleteConfirmModal
        isOpen={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={apply}
        title={t('unitSensors.template.title')}
        message={t('unitSensors.template.replace', {
          count: current,
          type: name,
          template: deviceType.sensorTemplate.map((entry) => entry.name).join(', '),
        })}
        confirmLabel={t('unitSensors.template.confirm')}
        isLoading={busy}
      />
    </>
  );
}
