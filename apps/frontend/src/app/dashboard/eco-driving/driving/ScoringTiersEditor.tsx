import { useTranslation } from 'react-i18next';
import { Input, Label } from '@/components/ui';

export interface ScoringTierDraft {
  minValue: number;
  weight: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export interface CriterionDraft {
  key: string;
  name: string;
  tiers: ScoringTierDraft[];
}

interface ScoringTiersEditorProps {
  criteria: CriterionDraft[];
  onChange: (criteria: CriterionDraft[]) => void;
}

/**
 * A criterion's tiers are edited in place, never added, removed or reordered,
 * so the position is a stable identity. Keying on the values remounted the row
 * on every keystroke and the field lost focus after one character.
 */
function tierKey(criterion: string, i: number): string {
  return `${criterion}-tier-${i}`;
}

/**
 * Weights and tiers per scoring criterion. Edits stay a draft until
 * the panel applies them; new weights only price violations closed after the
 * apply, which the hint under the heading says out loud.
 */
export function ScoringTiersEditor({ criteria, onChange }: ScoringTiersEditorProps) {
  const { t } = useTranslation();

  const setTier = (ci: number, ti: number, patch: Partial<ScoringTierDraft>) =>
    onChange(
      criteria.map((c, i) =>
        i === ci ? { ...c, tiers: c.tiers.map((x, j) => (j === ti ? { ...x, ...patch } : x)) } : c
      )
    );

  if (criteria.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('driving.noData')}</p>;
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium">{t('driving.weights')}</h3>
      {criteria.map((c, ci) => (
        <fieldset key={c.key} className="rounded-md border border-border p-3">
          <legend className="px-1 text-sm font-medium">{c.name}</legend>
          <div className="space-y-2">
            {c.tiers.map((tier, ti) => (
              <div key={tierKey(c.key, ti)} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <Label htmlFor={`${c.key}-${ti}-min`}>{t('driving.minValue')}</Label>
                  <Input
                    id={`${c.key}-${ti}-min`}
                    type="number"
                    min={0}
                    step="any"
                    value={tier.minValue}
                    onChange={(e) => setTier(ci, ti, { minValue: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <Label htmlFor={`${c.key}-${ti}-w`}>{t('driving.weight')}</Label>
                  <Input
                    id={`${c.key}-${ti}-w`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={tier.weight}
                    onChange={(e) => setTier(ci, ti, { weight: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <Label htmlFor={`${c.key}-${ti}-s`}>{t('driving.severity')}</Label>
                  <select
                    id={`${c.key}-${ti}-s`}
                    className="min-h-[44px] w-full rounded-md border border-border bg-card px-3 text-sm"
                    value={tier.severity}
                    onChange={(e) =>
                      setTier(ci, ti, { severity: e.target.value as ScoringTierDraft['severity'] })
                    }
                  >
                    {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
