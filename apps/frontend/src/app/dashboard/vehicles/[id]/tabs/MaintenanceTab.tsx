import { NotebookPen, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, SegmentedControl } from '@/components/ui';
import { IntervalsTab, JournalTab, MaintenanceModals } from '../../../maintenance/components';
import { useMaintenancePage } from '../../../maintenance/hooks';

type View = 'intervals' | 'journal';

/**
 * "Maintenance": the maintenance screen narrowed to this vehicle — its intervals with
 * the same actions, and its journal with the same filters, export and forms.
 */
export function MaintenanceTab({ vehicleId }: { vehicleId: string }) {
  const { t } = useTranslation();
  const page = useMaintenancePage(vehicleId);
  const [view, setView] = useState<View>('intervals');
  // The journal row open in the panel. Local: the vehicle page owns its URL.
  const [openId, setOpenId] = useState<string | null>(null);
  const [panelTab, setPanelTab] = useState('home');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          options={[
            { value: 'intervals', label: t('maintenance.intervals') },
            { value: 'journal', label: t('maintenance.journal') },
          ]}
          value={view}
          onChange={setView}
          stretch={false}
          aria-label={t('vehiclePage.tabs.maintenance')}
        />
        {page.canEdit ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => page.newRecord()}>
              <NotebookPen className="h-4 w-4" />
              {t('maintenance.recordNew')}
            </Button>
            <Button onClick={page.openCreate}>
              <Plus className="h-4 w-4" />
              {t('maintenance.newPlan')}
            </Button>
          </div>
        ) : null}
      </div>
      {view === 'intervals' ? (
        <IntervalsTab
          plans={page.plans}
          allPlans={page.allPlans}
          isLoading={page.isLoading}
          isError={page.isError}
          onRetry={page.refetch}
          canEdit={page.canEdit}
          filter={page.filter}
          onFilter={page.setFilter}
          onComplete={page.setCompleting}
          onEdit={page.openEdit}
          onDelete={page.askDelete}
          singleVehicle
        />
      ) : (
        <JournalTab
          plans={page.allPlans}
          canEdit={page.canEdit}
          panel={{
            selectedId: openId,
            tab: panelTab,
            onSelect: (id) => {
              setOpenId(id);
              if (!id) setPanelTab('home');
            },
            onTab: setPanelTab,
          }}
          editing={{
            canEdit: page.canEdit,
            plans: page.allPlans,
            isSaving: page.isUpdatingRecord,
            onSave: page.updateRecord,
          }}
          vehicleId={vehicleId}
        />
      )}
      <MaintenanceModals page={page} />
    </div>
  );
}
