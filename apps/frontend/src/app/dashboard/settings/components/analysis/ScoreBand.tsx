import { useTranslation } from 'react-i18next';
import { Input, Label } from '@/components/ui';

interface BandBound {
  value: number;
  suffix: string;
  onChange: (next: number) => void;
}

interface ScoreBandProps {
  label: string;
  hint: string;
  good: BandBound;
  poor: BandBound;
  disabled?: boolean;
}

/**
 * The two ends of one behaviour's scale.
 *
 * Both bounds are shown together because they only mean anything as a pair: the
 * score is a straight line drawn between them, and an operator moving one
 * without seeing the other is guessing at the slope.
 */
export function ScoreBand({ label, hint, good, poor, disabled }: ScoreBandProps) {
  const { t } = useTranslation();
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <div className="border border-border rounded-md p-4">
      <Label className="text-sm">{label}</Label>
      <p className="text-xs text-muted-foreground mt-1">{hint}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 items-stretch">
        <BoundInput
          id={`${slug}-good`}
          label={t('analysisSettings.scoring.goodBound')}
          bound={good}
          disabled={disabled}
        />
        <BoundInput
          id={`${slug}-poor`}
          label={t('analysisSettings.scoring.poorBound')}
          bound={poor}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

function BoundInput({
  id,
  label,
  bound,
  disabled,
}: {
  id: string;
  label: string;
  bound: BandBound;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <Label className="text-xs text-muted-foreground" htmlFor={id}>
        {label}
      </Label>
      <div className="flex items-center gap-2 mt-1 mt-auto pt-1">
        <Input
          id={id}
          type="number"
          value={bound.value}
          disabled={disabled}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (Number.isFinite(next)) bound.onChange(next);
          }}
        />
        <span className="text-xs text-muted-foreground shrink-0">{bound.suffix}</span>
      </div>
    </div>
  );
}
