import { ModalShell } from '@routly/ui';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { DEFAULT_BANDS, type ScoreBands } from '@/components/scoring/scoreMath';
import { Button, Input, Label, Spinner } from '@/components/ui';
import { useScoringProfile, useUpsertAnalysisProfile } from '@/hooks';
import { type CriterionDraft, ScoringTiersEditor } from './ScoringTiersEditor';
import { calculatorsLayer, orgLayer, scoringLayer } from './settingsLayer';
import { CALCULATORS, useCalculatorsProfile } from './useCalculatorsProfile';

function bandsValid(b: { excellent: number; good: number; average: number }): boolean {
  const inRange = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100;
  return (
    inRange(b.excellent) &&
    inRange(b.good) &&
    inRange(b.average) &&
    b.excellent > b.good &&
    b.good > b.average
  );
}

/**
 * Scoring settings (ADMIN+): metric, level bands, minimum mileage, and
 * per-criterion weights/tiers. Draft + Apply — nothing writes until Apply,
 * and Reset restores the server state.
 */
export function DrivingSettingsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const scoring = useScoringProfile(open);
  const calculators = useCalculatorsProfile(open);
  const upsert = useUpsertAnalysisProfile();

  const server = scoring.data?.effective;
  const [metric, setMetric] = useState<'distance' | 'duration'>('distance');
  const [bands, setBands] = useState<ScoreBands>({ ...DEFAULT_BANDS });
  const [minKm, setMinKm] = useState(10);
  const [criteria, setCriteria] = useState<CriterionDraft[]>([]);
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    if (!open || seeded || !server || !calculators.data) return;
    const ds = server.drivingScore;
    setMetric(ds?.metric ?? 'distance');
    setBands({ ...DEFAULT_BANDS, ...ds?.bands });
    setMinKm(ds?.minDistanceKm ?? 10);
    setCriteria(
      Object.entries(calculators.data.effective)
        .filter(([, c]) => c.scoring)
        .map(([key, c]) => ({
          key,
          name: c.name ?? key,
          tiers: (c.scoring?.tiers ?? []).map((tier) => ({ ...tier })),
        }))
    );
    setSeeded(true);
  }, [open, seeded, server, calculators.data]);

  useEffect(() => {
    if (!open) setSeeded(false);
  }, [open]);

  const valid = bandsValid(bands);
  const dirty = useMemo(() => {
    if (!server || !calculators.data) return false;
    const ds = server.drivingScore;
    return (
      metric !== (ds?.metric ?? 'distance') ||
      bands.excellent !== (ds?.bands?.excellent ?? 95) ||
      bands.good !== (ds?.bands?.good ?? 80) ||
      bands.average !== (ds?.bands?.average ?? 60) ||
      minKm !== (ds?.minDistanceKm ?? 10) ||
      JSON.stringify(criteria) !==
        JSON.stringify(
          Object.entries(calculators.data.effective)
            .filter(([, c]) => c.scoring)
            .map(([key, c]) => ({ key, name: c.name ?? key, tiers: c.scoring?.tiers ?? [] }))
        )
    );
  }, [server, calculators.data, metric, bands, minKm, criteria]);

  if (!open) return null;

  const apply = async () => {
    if (!valid || !calculators.data || !scoring.data) return;
    try {
      // Each PUT replaces the org layer, so both start from what it holds.
      await upsert.mutateAsync({
        kind: 'scoring',
        scope: 'ORGANIZATION',
        config: scoringLayer(orgLayer(scoring.data.profiles), {
          metric,
          bands,
          minDistanceKm: minKm,
        }),
      });
      const next = calculatorsLayer(
        orgLayer(calculators.data.profiles),
        calculators.data.effective,
        criteria
      );
      await upsert.mutateAsync({ kind: CALCULATORS, scope: 'ORGANIZATION', config: next });
      toast.success(t('driving.draftApplied'));
      onClose();
    } catch {
      toast.error(t('driving.applyFailed'));
    }
  };

  const loading = scoring.isLoading || calculators.isLoading;
  const failed = scoring.error ?? calculators.error;

  return (
    <ModalShell onClose={onClose} isBusy={upsert.isPending} className="max-w-lg">
      <h2 className="text-lg font-semibold">{t('driving.settings')}</h2>
      {loading ? (
        <Spinner label={t('common.loading')} />
      ) : failed ? (
        <p className="text-sm text-error">{t('driving.loadFailed')}</p>
      ) : (
        <div className="space-y-4">
          <div>
            <Label htmlFor="driving-metric">{t('driving.metric')}</Label>
            <select
              id="driving-metric"
              className="mt-1 min-h-[44px] w-full rounded-md border border-border bg-card px-3 text-sm"
              value={metric}
              onChange={(e) => setMetric(e.target.value as 'distance' | 'duration')}
            >
              <option value="distance">{t('driving.metricDistance')}</option>
              <option value="duration">{t('driving.metricDuration')}</option>
            </select>
          </div>
          <fieldset>
            <legend className="text-sm font-medium">{t('driving.bands')}</legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(['excellent', 'good', 'average'] as const).map((band) => (
                <div key={band}>
                  <Label htmlFor={`driving-band-${band}`}>{t(`driving.levels.${band}`)}</Label>
                  <Input
                    id={`driving-band-${band}`}
                    type="number"
                    min={0}
                    max={100}
                    value={bands[band]}
                    onChange={(e) => setBands({ ...bands, [band]: Number(e.target.value) })}
                  />
                </div>
              ))}
            </div>
            {!valid && <p className="mt-1 text-xs text-error">{t('driving.invalidBands')}</p>}
          </fieldset>
          <div>
            <Label htmlFor="driving-minkm">{t('driving.minDistanceKm')}</Label>
            <Input
              id="driving-minkm"
              type="number"
              min={0}
              step="any"
              value={minKm}
              onChange={(e) => setMinKm(Number(e.target.value))}
            />
          </div>
          <ScoringTiersEditor criteria={criteria} onChange={setCriteria} />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setSeeded(false)}
              disabled={!dirty || upsert.isPending}
            >
              {t('driving.reset')}
            </Button>
            <Button onClick={apply} disabled={!dirty || !valid || upsert.isPending}>
              {t('driving.apply')}
            </Button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
