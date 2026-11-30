import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Switch } from '@/components/ui';
import type { EventActionInput } from '@/lib/api';

type ToggleKey = 'notifyInApp' | 'notifyEmail' | 'notifyWebhook' | 'notifyPush' | 'isEnabled';

interface ChannelTogglesProps {
  draft: EventActionInput;
  onChange: (key: ToggleKey, value: boolean) => void;
}

const TOGGLES = [
  { key: 'notifyInApp', labelKey: 'alerts.actions.inApp' },
  { key: 'notifyEmail', labelKey: 'alerts.actions.email' },
  { key: 'notifyWebhook', labelKey: 'alerts.actions.webhook' },
  { key: 'notifyPush', labelKey: 'alerts.actions.push' },
  { key: 'isEnabled', labelKey: 'alerts.actions.enabled' },
] as const satisfies readonly { key: ToggleKey; labelKey: string }[];

export function ChannelToggles({ draft, onChange }: ChannelTogglesProps) {
  const { t } = useTranslation();
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground">
        {t('alerts.actions.channels')}
      </legend>
      <div className="flex flex-wrap gap-6">
        {TOGGLES.map(({ key, labelKey }) => (
          <Toggle
            key={key}
            label={t(labelKey)}
            checked={draft[key]}
            onChange={(value) => onChange(key, value)}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  // Wrapping the switch is not enough on its own: Radix renders a button, and
  // the pairing has to be spelled out for it to be announced with its name.
  const switchId = useId();
  return (
    <label htmlFor={switchId} className="flex items-center gap-2 text-sm text-foreground">
      <Switch id={switchId} checked={checked} onCheckedChange={onChange} />
      {label}
    </label>
  );
}
