import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, SegmentedControl } from '@/components/ui';

interface AlertStateTabsProps {
  state: 'open' | 'resolved';
  unseen: boolean;
  newCount: number;
  openCount: number;
  resolvedCount: number;
  onStateChange: (state: 'open' | 'resolved') => void;
  onToggleUnseen: () => void;
}

export function AlertStateTabs({
  state,
  unseen,
  newCount,
  openCount,
  resolvedCount,
  onStateChange,
  onToggleUnseen,
}: AlertStateTabsProps) {
  const { t } = useTranslation();
  const tabs = useMemo(
    () => [
      { value: 'open' as const, label: `${t('alerts.tabOpen')} · ${openCount}` },
      { value: 'resolved' as const, label: `${t('alerts.tabResolved')} · ${resolvedCount}` },
    ],
    [t, openCount, resolvedCount]
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SegmentedControl options={tabs} value={state} onChange={onStateChange} />
      {state === 'open' && newCount > 0 && (
        <Button
          variant={unseen ? 'default' : 'outline'}
          aria-pressed={unseen}
          onClick={onToggleUnseen}
        >
          <span className="size-2 rounded-full bg-accent" aria-hidden="true" />
          {t('alerts.unseenToggle', { count: newCount })}
        </Button>
      )}
    </div>
  );
}
