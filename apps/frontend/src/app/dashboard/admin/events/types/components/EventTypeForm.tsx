import { isCalculatorOwnedSlug } from '@routly/shared';
import { Eye, FileOutput, Info, Loader2, Settings, X, Zap } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import type { EventTypeWithCategory } from '@/lib/api';
import type { EditScope } from '../payload';
import type { EventTypeFormData } from '../types';
import { DisplayTab } from './DisplayTab';
import { formDefaults } from './formDefaults';
import { GeneralTab } from './GeneralTab';
import { OutputSensors } from './OutputSensors';
import { TriggerTab } from './TriggerTab';

type TabId = 'general' | 'trigger' | 'output' | 'display';

const tabs = [
  { id: 'general', labelKey: 'admin.general', icon: Settings },
  { id: 'trigger', labelKey: 'admin.trigger', icon: Zap },
  { id: 'output', labelKey: 'admin.output', icon: FileOutput },
  { id: 'display', labelKey: 'admin.display', icon: Eye },
] as const;

interface EventTypeFormProps {
  eventType?: EventTypeWithCategory;
  /** What the API lets this person change; the rest shows read-only. */
  scope: EditScope;
  onSubmit: (data: EventTypeFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

/** A note above a read-only section saying why it cannot be changed. */
function LockedNote({ children }: { children: ReactNode }) {
  return (
    <p className="mb-4 flex items-start gap-2 rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}

export function EventTypeForm({
  eventType,
  scope,
  onSubmit,
  onCancel,
  isLoading,
}: EventTypeFormProps) {
  const { t } = useTranslation();
  // An org admin can change only the display of a system type, so open there.
  const firstTab: TabId = scope === 'display' ? 'display' : 'general';
  const [activeTab, setActiveTab] = useState<TabId>(firstTab);
  const viewOnly = scope === 'view';
  const displayOnly = scope === 'display' || viewOnly;
  // The API locks a system type's trigger for everyone, SUPER_ADMIN included.
  const triggerLocked = scope !== 'all';
  const calculatorOwned = eventType ? isCalculatorOwnedSlug(eventType.slug) : false;
  // Geofence entry and exit are written by the geofence calculator for every
  // zone, so there is no zone to show or pick here — the zone's own alert
  // settings decide. A zone picker, even a disabled one, would suggest otherwise.
  // Fills and drains are the same: the fuel module decides, not a sensor leap.
  const ownerNote = !calculatorOwned
    ? null
    : eventType?.triggerType === 'GEOFENCE'
      ? t('admin.geofenceTriggerFromZones')
      : eventType?.triggerType === 'SENSOR_LEAP'
        ? t('admin.fuelTriggerFromModule')
        : null;

  const methods = useForm<EventTypeFormData>({ defaultValues: formDefaults(eventType) });

  const {
    handleSubmit,
    formState: { errors, isDirty },
    reset,
  } = methods;

  // BUG-020 fix: Reset form when editing different event type
  // We intentionally only depend on eventType?.id to reset when switching event types,
  // not on individual properties which would cause unwanted resets on any change
  useResetOnChange([eventType?.id, reset], () => {
    reset(formDefaults(eventType));
    setActiveTab(firstTab);
  });

  const hasErrors = Object.keys(errors).length > 0;
  const displayOnlyNote = displayOnly && (
    <LockedNote>{viewOnly ? t('admin.typeViewOnly') : t('admin.systemTypeDisplayOnly')}</LockedNote>
  );

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex h-full flex-col p-4 sm:p-5">
        <Tabs
          value={activeTab}
          onValueChange={(tab) => setActiveTab(tab as TabId)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <TabsList className="mb-4 flex w-full sm:inline-flex sm:w-auto xl:flex xl:w-full">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  icon={<Icon className="size-4 max-sm:hidden xl:hidden" />}
                  className="max-sm:flex-1 max-sm:px-2 xl:flex-1 xl:px-2"
                >
                  {t(tab.labelKey)}
                </TabsTrigger>
              );
            })}
          </TabsList>

          {/* A disabled fieldset disables every control in it, so a locked tab
              still shows its values but offers nothing the API would refuse. */}
          <div className="flex-1 overflow-y-auto px-1">
            <TabsContent value="general" className="mt-0">
              {displayOnlyNote}
              <fieldset disabled={displayOnly} className="min-w-0">
                <GeneralTab slugLocked={triggerLocked} />
              </fieldset>
            </TabsContent>
            <TabsContent value="trigger" className="mt-0">
              {ownerNote ? (
                <LockedNote>{ownerNote}</LockedNote>
              ) : (
                <>
                  {/* Speeding, idle and harsh driving: a detector records them
                      and reads its threshold from this trigger, which does not
                      fire on its own. */}
                  {calculatorOwned && <LockedNote>{t('admin.calculatorTrigger')}</LockedNote>}
                  {displayOnlyNote ||
                    (triggerLocked && <LockedNote>{t('admin.systemTriggerLocked')}</LockedNote>)}
                  <fieldset disabled={triggerLocked} className="min-w-0">
                    <TriggerTab />
                  </fieldset>
                </>
              )}
            </TabsContent>
            <TabsContent value="output" className="mt-0">
              {displayOnlyNote}
              <fieldset disabled={displayOnly} className="min-w-0">
                <OutputSensors />
              </fieldset>
            </TabsContent>
            <TabsContent value="display" className="mt-0">
              <fieldset disabled={viewOnly} className="min-w-0">
                <DisplayTab
                  isSystem={eventType?.isSystem ?? false}
                  eventTypeId={eventType?.id}
                  overridden={eventType?.displayOverridden ?? false}
                />
              </fieldset>
            </TabsContent>
          </div>
        </Tabs>

        {hasErrors && (
          <div className="mt-4 p-3 bg-error/12 border border-error/25 rounded-md">
            <p className="text-sm text-error">{t('admin.fixErrors')}</p>
          </div>
        )}

        {/* Actions: a manager reads the type and has nothing to save here. */}
        {!viewOnly && (
          <div className="mt-6 flex items-center justify-end gap-3 border-t border-border pt-4 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-4 max-md:-mb-4 max-md:bg-card max-md:px-4 max-md:py-3 sm:max-md:-mx-5 sm:max-md:-mb-5 sm:max-md:px-5">
            <Button variant="ghost" type="button" onClick={onCancel} disabled={isLoading}>
              <X className="w-4 h-4" />
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={isLoading || !isDirty}>
              {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              {eventType ? t('common.save') : t('common.create')}
            </Button>
          </div>
        )}
      </form>
    </FormProvider>
  );
}
