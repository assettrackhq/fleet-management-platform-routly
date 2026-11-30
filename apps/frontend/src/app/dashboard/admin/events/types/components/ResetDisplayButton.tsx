import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { useResetEventTypeDisplay } from '@/hooks';
import type { EventTypeFormData } from '../types';
import { eventTypeDisplay } from './display';

interface ResetDisplayButtonProps {
  eventTypeId: string;
}

/** Drops the organization's display of a system state; the default shows again. */
export function ResetDisplayButton({ eventTypeId }: ResetDisplayButtonProps) {
  const { t } = useTranslation();
  const { getValues, reset } = useFormContext<EventTypeFormData>();
  const mutation = useResetEventTypeDisplay();
  const [done, setDone] = useState(false);

  if (done) return null;

  const onReset = async () => {
    try {
      const eventType = await mutation.mutateAsync(eventTypeId);
      reset({ ...getValues(), display: eventTypeDisplay(eventType) });
      setDone(true);
      toast.success(t('admin.displayResetDone'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('admin.displayResetFailed'));
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted/40 p-3">
      <p className="text-sm text-muted-foreground">{t('admin.displayOverriddenHint')}</p>
      <Button type="button" variant="outline" onClick={onReset} disabled={mutation.isPending}>
        <RotateCcw className="size-4" />
        {t('admin.resetDisplay')}
      </Button>
    </div>
  );
}
