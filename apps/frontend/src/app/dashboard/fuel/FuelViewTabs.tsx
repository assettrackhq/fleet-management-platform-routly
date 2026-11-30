import { useTranslation } from 'react-i18next';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui';

export type FuelView = 'events' | 'summary';

interface FuelViewTabsProps {
  view: FuelView;
  onChange: (view: FuelView) => void;
}

/** The section's two views: the events table it opens on, and the KPIs and charts. */
export function FuelViewTabs({ view, onChange }: FuelViewTabsProps) {
  const { t } = useTranslation();
  return (
    <Tabs value={view} onValueChange={(next) => onChange(next as FuelView)}>
      <TabsList aria-label={t('recordTables.fuel.views')}>
        <TabsTrigger value="events" className="min-h-[44px]">
          {t('recordTables.fuel.viewEvents')}
        </TabsTrigger>
        <TabsTrigger value="summary" className="min-h-[44px]">
          {t('recordTables.fuel.viewSummary')}
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
