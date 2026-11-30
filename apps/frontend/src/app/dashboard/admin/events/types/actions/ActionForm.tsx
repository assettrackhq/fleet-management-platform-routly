import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input, Label, SELECT_CONTROL } from '@/components/ui';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import { useGeofences, useGroups, useVehicles } from '@/hooks';
import { useLocalisedOptions } from '@/hooks/useLocalisedOptions';
import type { EventAction, EventActionInput, EventActionTrigger, Severity } from '@/lib/api';
import { ChannelToggles } from './ChannelToggles';
import { MessageField } from './MessageField';

interface ActionFormProps {
  eventTypeId: string;
  action?: EventAction;
  onSave: (data: EventActionInput) => void;
  onCancel: () => void;
  isSaving?: boolean;
}

const SEVERITIES: Severity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

function emptyAction(eventTypeId: string): EventActionInput {
  return {
    eventTypeId,
    name: '',
    trigger: 'START',
    messageTemplate: null,
    severity: null,
    vehicleIds: [],
    groupIds: [],
    geofenceIds: [],
    notifyInApp: true,
    notifyEmail: false,
    notifyWebhook: false,
    notifyPush: false,
    dedupeWindowSec: 300,
    isEnabled: true,
  };
}

/**
 * An action in one form: when it fires, for whose, where, what it says, and where it goes.
 *
 * Scope is deliberately three independent lists rather than a mode selector.
 * Vehicles and groups are a union — an action naming both fires for either — and
 * geofences narrow on top of that, because "speeding, for the northern depot's
 * trucks, only inside the yard" is one sentence and should be one form.
 */
export function ActionForm({ eventTypeId, action, onSave, onCancel, isSaving }: ActionFormProps) {
  const { t } = useTranslation();
  const localise = useLocalisedOptions();
  const [draft, setDraft] = useState<EventActionInput>(() =>
    action ? { ...action } : emptyAction(eventTypeId)
  );

  const { data: vehicles } = useVehicles({ limit: 200 });
  const { data: groups } = useGroups({ limit: 200 });
  const { data: geofences } = useGeofences({ limit: 200, isActive: true });

  const set = <K extends keyof EventActionInput>(key: K, value: EventActionInput[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const triggerOptions: { value: EventActionTrigger; label: string }[] = [
    { value: 'START', label: t('alerts.actions.triggerStart') },
    { value: 'END', label: t('alerts.actions.triggerEnd') },
    { value: 'BOTH', label: t('alerts.actions.triggerBoth') },
  ];

  const severityOptions = useMemo(
    () => [
      { value: '', labelKey: 'alerts.actions.severityInherit' as const },
      ...SEVERITIES.map((severity) => ({
        value: severity,
        labelKey: `alerts.severity.${severity}` as const,
      })),
    ],
    []
  );

  const isValid = draft.name.trim().length > 0;

  return (
    <Card className="gap-4 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="action-name">{t('alerts.actions.name')}</Label>
          <Input
            id="action-name"
            value={draft.name}
            onChange={(event) => set('name', event.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="action-trigger">{t('alerts.actions.trigger')}</Label>
          <select
            id="action-trigger"
            value={draft.trigger}
            onChange={(event) => set('trigger', event.target.value as EventActionTrigger)}
            className={SELECT_CONTROL}
          >
            {triggerOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="action-severity">{t('alerts.actions.severity')}</Label>
          <select
            id="action-severity"
            value={draft.severity ?? ''}
            onChange={(event) => set('severity', (event.target.value || null) as Severity | null)}
            className={SELECT_CONTROL}
          >
            {localise(severityOptions).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="action-dedupe">{t('alerts.actions.dedupe')}</Label>
          <Input
            id="action-dedupe"
            type="number"
            min={0}
            max={86400}
            value={draft.dedupeWindowSec}
            onChange={(event) => set('dedupeWindowSec', Number(event.target.value))}
          />
          <p className="text-xs text-muted-foreground">{t('alerts.actions.dedupeHint')}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>{t('alerts.actions.vehicles')}</Label>
          <MultiSelectCombobox
            ariaLabel={t('alerts.actions.vehicles')}
            options={(vehicles?.data ?? []).map((v) => ({ value: v.id, label: v.name }))}
            value={draft.vehicleIds}
            onChange={(value) => set('vehicleIds', value)}
            placeholder={t('alerts.actions.scopeAll')}
          />
        </div>
        <div className="space-y-1.5">
          <Label>{t('alerts.actions.groups')}</Label>
          <MultiSelectCombobox
            ariaLabel={t('alerts.actions.groups')}
            options={(groups?.data ?? []).map((g) => ({ value: g.id, label: g.name }))}
            value={draft.groupIds}
            onChange={(value) => set('groupIds', value)}
            placeholder={t('alerts.actions.scopeAll')}
          />
        </div>
        <div className="space-y-1.5">
          <Label>{t('alerts.actions.geofences')}</Label>
          <MultiSelectCombobox
            ariaLabel={t('alerts.actions.geofences')}
            options={(geofences?.data ?? []).map((g) => ({ value: g.id, label: g.name }))}
            value={draft.geofenceIds}
            onChange={(value) => set('geofenceIds', value)}
            placeholder={t('alerts.actions.scopeAll')}
          />
          <p className="text-xs text-muted-foreground">{t('alerts.actions.geofencesHint')}</p>
        </div>
      </div>

      <MessageField
        value={draft.messageTemplate ?? ''}
        onChange={(value) => set('messageTemplate', value || null)}
      />

      <ChannelToggles draft={draft} onChange={set} />

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
        <Button disabled={!isValid || isSaving} onClick={() => onSave(draft)}>
          {t('common.save')}
        </Button>
      </div>
    </Card>
  );
}
