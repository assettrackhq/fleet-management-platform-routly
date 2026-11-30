import { NotebookPen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import type { JournalPreset } from './JournalFilters';
import { widerPresets } from './widerPresets';

interface JournalWidenProps {
  preset: JournalPreset;
  onPreset: (preset: JournalPreset) => void;
}

/** "Show 90 days" / "Show year": the way out of a period with little in it. */
function JournalWiden({ preset, onPreset }: JournalWidenProps) {
  const { t } = useTranslation();
  return (
    <>
      {widerPresets(preset).map((option) => (
        <Button
          key={option.value}
          variant="outline"
          size="sm"
          onClick={() => onPreset(option.value)}
        >
          {t('maintenance.showPeriod', { period: t(`maintenance.${option.label}`) })}
        </Button>
      ))}
    </>
  );
}

interface JournalEmptyActionsProps extends JournalWidenProps {
  onLogWork?: () => void;
}

/** What to do about a period with nothing in it: log the work, or look wider. */
export function JournalEmptyActions({ preset, onPreset, onLogWork }: JournalEmptyActionsProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {onLogWork && (
        <Button size="sm" onClick={onLogWork}>
          <NotebookPen className="h-4 w-4" />
          {t('maintenance.recordNew')}
        </Button>
      )}
      <JournalWiden preset={preset} onPreset={onPreset} />
    </div>
  );
}

/** Under a table with a few rows: say so, and offer the longer periods. */
export function JournalSparseHint({ preset, onPreset }: JournalWidenProps) {
  const { t } = useTranslation();
  return (
    <span className="flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
      {t('maintenance.fewRecords')}
      <JournalWiden preset={preset} onPreset={onPreset} />
    </span>
  );
}
