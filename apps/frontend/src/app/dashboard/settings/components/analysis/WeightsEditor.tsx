import { useTranslation } from 'react-i18next';
import { Input, Label } from '@/components/ui';
import { cn } from '@/lib/utils';

import { WEIGHTS, type Weights, weightsAreValid, weightsTotal } from './weights';

/**
 * What each behaviour is worth.
 *
 * Edited as whole percentages because that is how the question is asked — "how
 * much of the score is fuel" — and validated as a set: the API refuses weights
 * that do not add to one, since a score on a different scale from every other
 * fleet's is not comparable to anything, including its own history.
 */
export function WeightsEditor({
  weights,
  onChange,
  disabled,
}: {
  weights: Weights;
  onChange: (next: Weights) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const total = weightsTotal(weights);
  const isValid = weightsAreValid(weights);

  return (
    <div className="px-6 py-4">
      <Label className="text-sm">{t('analysisSettings.scoring.weights')}</Label>
      <p className="text-xs text-muted-foreground mt-1">
        {t('analysisSettings.scoring.weightsHint')}
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 mt-3">
        {WEIGHTS.map((weight) => (
          <div key={weight.key}>
            <Label className="text-xs text-muted-foreground" htmlFor={`weight-${weight.key}`}>
              {t(`analysisSettings.scoring.${weight.key}` as const)}
            </Label>
            <div className="flex items-center gap-2 mt-1">
              <Input
                id={`weight-${weight.key}`}
                type="number"
                min={0}
                max={100}
                value={Math.round(weights[weight.key] * 1000) / 10}
                disabled={disabled}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (!Number.isFinite(next)) return;
                  onChange({ ...weights, [weight.key]: Math.round(next * 10) / 1000 });
                }}
              />
              <span className="text-xs text-muted-foreground">%</span>
            </div>
          </div>
        ))}
      </div>

      <p className={cn('text-xs mt-2', isValid ? 'text-muted-foreground' : 'text-error')}>
        {t('analysisSettings.scoring.weightsTotal', { total: Math.round(total * 1000) / 10 })}
        {isValid ? '' : t('analysisSettings.scoring.weightsInvalid')}
      </p>
    </div>
  );
}
