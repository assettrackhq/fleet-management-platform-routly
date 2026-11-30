import { Loader2 } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { RecalculateOffer } from '@/components/recalculation/RecalculateOffer';
import { Button, Label, Spinner, Switch } from '@/components/ui';
import type { RecalculationModule } from '@/hooks';
import type { ProfileTarget } from '@/lib/api';
import type { ProfileLayer } from './useProfileLayer';

interface ProfileLayerFormProps<TConfig extends object> {
  layer: ProfileLayer<TConfig>;
  target: ProfileTarget;
  canEdit: boolean;
  /** What a unit's save offers to recalculate, since settings only change what is detected next. */
  recalculate?: RecalculationModule;
  /** The fields, drawn with the values shown at this rung. */
  children: (shown: TConfig) => ReactNode;
}

/**
 * One rung of a profile being edited (#115, #196): "Use … settings" keeps the
 * rung on what it inherits; switched off, the fields can be changed, and a
 * save stores only what differs. A unit's save offers a recalculation.
 */
export function ProfileLayerForm<TConfig extends object>({
  layer,
  target,
  canEdit,
  recalculate,
  children,
}: ProfileLayerFormProps<TConfig>) {
  const { t } = useTranslation();
  const id = useId();
  const [offer, setOffer] = useState(false);

  if (layer.isLoading || !layer.shown) {
    return (
      <div className="flex justify-center py-4">
        <Spinner />
      </div>
    );
  }

  const save = async () => {
    try {
      await layer.save();
      toast.success(t('unitProps.section.saved'));
      setOffer(target.scope === 'VEHICLE');
    } catch (error) {
      toast.error(t('unitProps.section.failed'), {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  };

  return (
    <div className="@container">
      <div className="mb-2 flex min-h-11 items-center gap-3">
        <Switch
          id={`${id}-inherit`}
          checked={layer.inherit}
          disabled={!canEdit}
          onCheckedChange={layer.setInherit}
        />
        <Label htmlFor={`${id}-inherit`} className="text-sm text-foreground">
          {t(`profileInheritance.useInherited.${target.scope}`)}
        </Label>
      </div>
      {children(layer.shown)}
      {canEdit ? (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <p className="mr-auto text-xs text-muted-foreground">
            {layer.customised === 0
              ? t('profileInheritance.inheritsAll')
              : t('profileInheritance.customised', { count: layer.customised })}
          </p>
          {layer.inherit ? null : (
            <Button
              type="button"
              variant="ghost"
              onClick={layer.resetToInherited}
              disabled={layer.customised === 0}
            >
              {t('profileInheritance.resetToInherited')}
            </Button>
          )}
          {layer.isDirty ? (
            <>
              <Button type="button" variant="ghost" onClick={layer.cancel}>
                {t('unitProps.section.cancel')}
              </Button>
              <Button type="button" onClick={save} disabled={layer.isSaving}>
                {layer.isSaving && <Loader2 className="size-4 animate-spin" />}
                {t('unitProps.section.save')}
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
      {canEdit && recalculate && target.scope === 'VEHICLE' ? (
        <RecalculateOffer
          module={recalculate}
          vehicleId={target.vehicleId}
          open={offer}
          onClose={() => setOffer(false)}
        />
      ) : null}
    </div>
  );
}
