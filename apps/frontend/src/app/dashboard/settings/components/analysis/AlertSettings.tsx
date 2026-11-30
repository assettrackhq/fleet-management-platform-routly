import { Bell, Loader2, Save } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Card, EmptyState, SearchInput, Spinner } from '@/components/ui';
import { useAlertSettings, useUpsertAnalysisProfile } from '@/hooks';
import { useResetOnChange } from '@/hooks/useResetOnChange';
import type { AlertSetting } from '@/lib/api';
import { AlertRow } from './AlertRow';

type Draft = { triggerConfig: Record<string, unknown>; isEnabled: boolean };

/**
 * Every alert the fleet can receive, and the numbers that decide when it fires.
 *
 * These are otherwise settable in two places and neither is this one: globally,
 * by an administrator, for every fleet at once — or on a single vehicle, one
 * row at a time. An operator who wants their own speeding limit would have to
 * write an override against every vehicle they own, and another one every time
 * they buy a van. This edits the fleet's layer, which sits between the two.
 */
export function AlertSettings({ canEdit }: { canEdit: boolean }) {
  const { t } = useTranslation();
  const { data, isLoading } = useAlertSettings();
  const upsert = useUpsertAnalysisProfile();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [search, setSearch] = useState('');

  useResetOnChange([data?.alerts], () => setDrafts(toDrafts(data?.alerts)));

  const visible = useMemo(() => {
    const alerts = data?.alerts ?? [];
    const needle = search.trim().toLowerCase();
    if (!needle) return alerts;
    return alerts.filter(
      (alert) =>
        alert.name.toLowerCase().includes(needle) ||
        alert.slug.toLowerCase().includes(needle) ||
        t(`admin.eventDomains.${alert.domain}` as 'admin.eventDomains.GENERAL')
          .toLowerCase()
          .includes(needle)
    );
  }, [data?.alerts, search, t]);

  const isDirty = useMemo(
    () => JSON.stringify(drafts) !== JSON.stringify(toDrafts(data?.alerts)),
    [drafts, data?.alerts]
  );

  if (isLoading || !data) {
    return (
      <Card className="px-6 py-10 flex items-center justify-center gap-0">
        <Spinner />
      </Card>
    );
  }

  const handleSave = async () => {
    // Only the alerts that differ from their event type are sent. Storing the
    // whole list would freeze today's definitions into the fleet's config, so a
    // corrected default would never reach anyone who had opened this page.
    const config: Record<string, unknown> = {};
    for (const alert of data.alerts) {
      const draft = drafts[alert.slug];
      if (!draft) continue;

      const override: Record<string, unknown> = {};
      const changedTrigger = diffTrigger(draft.triggerConfig, alert.defaults.triggerConfig);
      if (Object.keys(changedTrigger).length > 0) override.triggerConfig = changedTrigger;
      if (draft.isEnabled !== alert.defaults.isEnabled) override.isEnabled = draft.isEnabled;

      if (Object.keys(override).length > 0) config[alert.slug] = override;
    }

    try {
      await upsert.mutateAsync({ kind: 'alerts', scope: 'ORGANIZATION', config });
      toast.success(t('analysisSettings.alerts.savedToast'));
    } catch {
      toast.error(t('analysisSettings.alerts.saveFailed'));
    }
  };

  const customisedCount = data.alerts.filter((alert) => alert.isCustomised).length;

  return (
    <Card className="overflow-hidden gap-0 py-0">
      <div className="px-6 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-base font-semibold text-foreground">
            {t('analysisSettings.alerts.title')}
          </h3>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {t('analysisSettings.alerts.description')}
          {customisedCount > 0
            ? ` ${t('analysisSettings.alerts.customisedCount', {
                count: customisedCount,
                total: data.alerts.length,
              })}`
            : ''}
        </p>
      </div>

      {data.alerts.length > 6 ? (
        <div className="px-6 py-3 border-b border-border">
          <SearchInput
            value={search}
            onValueChange={setSearch}
            placeholder={t('analysisSettings.alerts.search')}
          />
        </div>
      ) : null}

      <div className="divide-y divide-border">
        {visible.map((alert) => {
          const draft = drafts[alert.slug];
          if (!draft) return null;
          return (
            <AlertRow
              key={alert.slug}
              alert={alert}
              draft={draft}
              canEdit={canEdit}
              onChange={(next) => setDrafts((current) => ({ ...current, [alert.slug]: next }))}
              onReset={() =>
                setDrafts((current) => ({ ...current, [alert.slug]: toDraft(alert, true) }))
              }
            />
          );
        })}

        {visible.length === 0 ? (
          <EmptyState
            className="py-8"
            title={
              data.alerts.length === 0
                ? t('analysisSettings.alerts.none')
                : t('analysisSettings.alerts.noMatches')
            }
          />
        ) : null}
      </div>

      {canEdit ? (
        <div className="px-6 py-4 border-t border-border">
          <Button
            className="inline-flex items-center justify-center gap-2"
            type="button"
            onClick={handleSave}
            disabled={!isDirty || upsert.isPending}
          >
            {upsert.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {t('analysisSettings.common.save')}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

function toDraft(alert: AlertSetting, useDefaults = false): Draft {
  const source = useDefaults ? alert.defaults : alert.effective;
  return {
    triggerConfig: { ...source.triggerConfig },
    isEnabled: source.isEnabled,
  };
}

function toDrafts(alerts: AlertSetting[] | undefined): Record<string, Draft> {
  const drafts: Record<string, Draft> = {};
  for (const alert of alerts ?? []) drafts[alert.slug] = toDraft(alert);
  return drafts;
}

/** Only the trigger keys the fleet has moved away from the event type. */
function diffTrigger(
  draft: Record<string, unknown>,
  defaults: Record<string, unknown>
): Record<string, unknown> {
  const changed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(draft)) {
    if (JSON.stringify(value) !== JSON.stringify(defaults[key])) changed[key] = value;
  }
  return changed;
}
