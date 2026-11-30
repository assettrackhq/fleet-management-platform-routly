import { Gauge, Loader2, RotateCcw, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Spinner } from '@/components/ui';
import { useScoringProfile } from '@/hooks';
import type { ScoringProfile } from '@/lib/api';
import { ScoreBand } from './ScoreBand';
import { useProfileForm } from './useProfileForm';
import { WeightsEditor } from './WeightsEditor';
import { weightsAreValid } from './weights';

const pct = (ratio: number) => Math.round(ratio * 1000) / 10;
const toRatio = (percent: number) => Math.round(percent * 10) / 1000;

/**
 * How a driver is judged.
 *
 * The shipped numbers describe a general mixed fleet, and a score is a
 * statement about a person: a refrigerated operator whose vehicles idle because
 * the load requires it, or a construction fleet whose accelerometer trips all
 * day on rough ground, will have every one of their drivers marked down by
 * bands that were never written for them.
 */
export function ScoringSettings({ canEdit }: { canEdit: boolean }) {
  const { t } = useTranslation();
  const { data, isLoading } = useScoringProfile();
  const form = useProfileForm<ScoringProfile>({
    kind: 'scoring',
    effective: data?.effective,
    defaults: data?.defaults,
  });

  if (isLoading || !data || !form.draft) {
    return (
      <Card className="px-6 py-10 flex items-center justify-center gap-0">
        <Spinner />
      </Card>
    );
  }

  const draft = form.draft;
  const canSave = form.isDirty && !form.isSaving && weightsAreValid(draft.weights);

  return (
    <Card className="overflow-hidden gap-0 py-0">
      <div className="px-6 py-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Gauge className="w-4 h-4 text-muted-foreground" />
          <h3 className="text-base font-semibold text-foreground">
            {t('analysisSettings.scoring.title')}
          </h3>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {t('analysisSettings.scoring.description')}
        </p>
      </div>

      <WeightsEditor
        weights={draft.weights}
        disabled={!canEdit}
        onChange={(weights) => form.setField('weights', weights)}
      />

      <div className="px-6 pb-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ScoreBand
          label={t('analysisSettings.scoring.idling')}
          hint={t('analysisSettings.scoring.idlingHint')}
          disabled={!canEdit}
          good={{
            value: pct(draft.idling.goodRatio),
            suffix: t('analysisSettings.units.percent'),
            onChange: (n) => form.setField('idling', { ...draft.idling, goodRatio: toRatio(n) }),
          }}
          poor={{
            value: pct(draft.idling.poorRatio),
            suffix: t('analysisSettings.units.percent'),
            onChange: (n) => form.setField('idling', { ...draft.idling, poorRatio: toRatio(n) }),
          }}
        />

        <ScoreBand
          label={t('analysisSettings.scoring.speeding')}
          hint={t('analysisSettings.scoring.speedingHint')}
          disabled={!canEdit}
          good={{
            value: draft.speeding.goodAvgExcessKmh,
            suffix: t('analysisSettings.units.kmh'),
            onChange: (n) => form.setField('speeding', { ...draft.speeding, goodAvgExcessKmh: n }),
          }}
          poor={{
            value: draft.speeding.poorAvgExcessKmh,
            suffix: t('analysisSettings.units.kmh'),
            onChange: (n) => form.setField('speeding', { ...draft.speeding, poorAvgExcessKmh: n }),
          }}
        />

        <ScoreBand
          label={t('analysisSettings.scoring.harsh')}
          hint={t('analysisSettings.scoring.harshHint')}
          disabled={!canEdit}
          good={{
            value: draft.harsh.goodPer100Km,
            suffix: t('analysisSettings.units.per100km'),
            onChange: (n) => form.setField('harsh', { ...draft.harsh, goodPer100Km: n }),
          }}
          poor={{
            value: draft.harsh.poorPer100Km,
            suffix: t('analysisSettings.units.per100km'),
            onChange: (n) => form.setField('harsh', { ...draft.harsh, poorPer100Km: n }),
          }}
        />

        <ScoreBand
          label={t('analysisSettings.scoring.rpm')}
          hint={t('analysisSettings.scoring.rpmHint', { rpm: draft.rpm.overRevRpm })}
          disabled={!canEdit}
          good={{
            value: pct(draft.rpm.goodRatio),
            suffix: t('analysisSettings.units.percent'),
            onChange: (n) => form.setField('rpm', { ...draft.rpm, goodRatio: toRatio(n) }),
          }}
          poor={{
            value: pct(draft.rpm.poorRatio),
            suffix: t('analysisSettings.units.percent'),
            onChange: (n) => form.setField('rpm', { ...draft.rpm, poorRatio: toRatio(n) }),
          }}
        />
      </div>

      {canEdit ? (
        <div className="px-6 py-4 border-t border-border flex flex-wrap items-center gap-3">
          <Button
            className="inline-flex items-center justify-center gap-2"
            type="button"
            onClick={form.save}
            disabled={!canSave}
          >
            {form.isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {t('analysisSettings.common.save')}
          </Button>
          <Button
            className="inline-flex items-center justify-center gap-2"
            type="button"
            variant="outline"
            onClick={form.resetToDefaults}
            disabled={form.changedCount === 0 && !form.isDirty}
          >
            <RotateCcw className="w-4 h-4" />
            {t('analysisSettings.common.restoreDefaults')}
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
