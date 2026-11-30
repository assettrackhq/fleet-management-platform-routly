import { RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Input, Label, Switch } from '@/components/ui';
import type { AlertSetting } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  humanise,
  isKnownAlert,
  isKnownTriggerField,
  trailingWord,
  UNIT_KEYS,
} from './alertLabels';

interface AlertRowProps {
  alert: AlertSetting;
  draft: { triggerConfig: Record<string, unknown>; isEnabled: boolean };
  onChange: (next: AlertRowProps['draft']) => void;
  onReset: () => void;
  canEdit: boolean;
}

/**
 * One alert, with the numbers that decide when it fires.
 *
 * Each event type declares its own trigger shape — a speed limit, a duration, a
 * sensor name — so the fields are rendered from the config itself rather than
 * from a list this page maintains. A page holding its own copy of every alert's
 * shape would need editing every time an alert gained a setting, and would
 * quietly stop showing the ones it had not heard of.
 */
export function AlertRow({ alert, draft, onChange, onReset, canEdit }: AlertRowProps) {
  const { t } = useTranslation();
  /**
   * The trigger fields come from the server, so a key cannot be checked at
   * compile time. Known ones are translated; anything an installation has added
   * falls back to a readable version of the key, since a blank label would be
   * worse than an untranslated one.
   */
  const fieldLabel = (key: string): { name: string; unit?: string } => {
    if (!isKnownTriggerField(key)) return { name: humanise(key) };

    const unitKey = UNIT_KEYS[trailingWord(key) as keyof typeof UNIT_KEYS];
    return {
      name: t(`analysisSettings.triggerFields.${key}`),
      unit: unitKey ? t(`analysisSettings.units.${unitKey}`) : undefined,
    };
  };

  /** For aria-label and anywhere a single string is needed. */
  const fieldText = (key: string): string => {
    const { name, unit } = fieldLabel(key);
    return unit ? `${name} (${unit})` : name;
  };

  const alertName = isKnownAlert(alert.slug)
    ? t(`analysisSettings.alertNames.${alert.slug}`)
    : alert.name;

  const entries = Object.entries(draft.triggerConfig).filter(
    ([, value]) => typeof value === 'number' || typeof value === 'boolean'
  );

  return (
    <div className={cn('px-6 py-4', !draft.isEnabled && 'opacity-60')}>
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-sm font-medium text-foreground">{alertName}</h4>
            <Badge variant="outline" className="text-xs">
              {t(`admin.eventDomains.${alert.domain}` as 'admin.eventDomains.GENERAL')}
            </Badge>
            {alert.isCustomised ? (
              <Badge className="text-xs">{t('analysisSettings.common.customised')}</Badge>
            ) : null}
          </div>
          {alert.description ? (
            <p className="text-xs text-muted-foreground mt-1 max-w-prose">{alert.description}</p>
          ) : null}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {alert.isCustomised && canEdit ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="inline-flex items-center gap-1.5"
              onClick={onReset}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('analysisSettings.common.reset')}
            </Button>
          ) : null}
          <Switch
            checked={draft.isEnabled}
            disabled={!canEdit}
            aria-label={t('analysisSettings.alerts.enable', { name: alertName })}
            onCheckedChange={(isEnabled) => onChange({ ...draft, isEnabled })}
          />
        </div>
      </div>

      {draft.isEnabled ? (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 items-end">
          {entries.map(([key, value]) =>
            typeof value === 'boolean' ? (
              <div key={key} className="flex items-center justify-between gap-2">
                <Label className="text-xs" htmlFor={`${alert.slug}-${key}`}>
                  {fieldText(key)}
                </Label>
                <Switch
                  id={`${alert.slug}-${key}`}
                  checked={value}
                  disabled={!canEdit}
                  aria-label={fieldText(key)}
                  onCheckedChange={(next) =>
                    onChange({ ...draft, triggerConfig: { ...draft.triggerConfig, [key]: next } })
                  }
                />
              </div>
            ) : (
              <div key={key}>
                <Label className="text-xs" htmlFor={`${alert.slug}-${key}`}>
                  {fieldLabel(key).name}{' '}
                  {/* Inline rather than flex: a flex row pushed the unit to the
                      far edge as soon as the name wrapped. The nowrap keeps
                      "км/ч" from breaking after its slash, and the explicit
                      space is what puts one in the accessible name. */}
                  {fieldLabel(key).unit ? (
                    <span className="whitespace-nowrap text-muted-foreground">
                      ({fieldLabel(key).unit})
                    </span>
                  ) : null}
                </Label>
                <Input
                  id={`${alert.slug}-${key}`}
                  className="mt-1 w-full"
                  type="number"
                  value={value as number}
                  disabled={!canEdit}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    if (!Number.isFinite(next)) return;
                    onChange({
                      ...draft,
                      triggerConfig: { ...draft.triggerConfig, [key]: next },
                    });
                  }}
                />
              </div>
            )
          )}
        </div>
      ) : null}
    </div>
  );
}
