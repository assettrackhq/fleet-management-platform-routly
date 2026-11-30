import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Card, Label, Spinner, Switch } from '@/components/ui';
import { useModuleToggles, useRole } from '@/hooks';
import { type ModuleToggles, setModuleToggles } from '@/lib/api';
import { moduleKeys } from '@/lib/queryKeys';

const MODULE_LABELS: Record<string, ParseKeys> = {
  alerts: 'nav.alertsPanel',
  reports: 'nav.reportsBuilder',
  kpi: 'nav.reportsOverview',
  geofences: 'nav.zones',
  drivers: 'nav.drivers',
  fuel: 'nav.fuel',
  ecoDriving: 'nav.ecoDriving',
  maintenance: 'nav.maintenance',
};

/**
 * Which parts of the product this fleet uses.
 *
 * Switching one off removes it from the navigation for everyone — an operator
 * with no geofences should not be told about them on every screen. It hides,
 * it does not delete: the data stays and the module comes back intact.
 */
export function ModuleSettings() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { isAdmin } = useRole();

  const { data, isLoading } = useModuleToggles();

  const save = useMutation({
    mutationFn: (enabled: ModuleToggles) => setModuleToggles(enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: moduleKeys.all });
      toast.success(t('settings.modules.saved'));
    },
    onError: (error: unknown) =>
      toast.error(error instanceof Error ? error.message : t('common.operationFailed')),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Spinner />
      </div>
    );
  }

  const enabled = data?.enabled ?? {};

  return (
    <Card className="gap-4 p-4">
      <div>
        <h2 className="text-sm font-medium text-foreground">{t('settings.modules.title')}</h2>
        <p className="text-xs text-muted-foreground">{t('settings.modules.hint')}</p>
      </div>

      <div className="space-y-3">
        {(data?.modules ?? []).map((module) => (
          <div key={module} className="flex items-center justify-between gap-4">
            <Label htmlFor={`module-${module}`}>
              {MODULE_LABELS[module] ? t(MODULE_LABELS[module]) : module}
            </Label>
            <Switch
              id={`module-${module}`}
              // Absent means on, which is also what the navigation assumes.
              checked={enabled[module] !== false}
              disabled={!isAdmin || save.isPending}
              onCheckedChange={(value) => save.mutate({ ...enabled, [module]: value })}
            />
          </div>
        ))}
      </div>
    </Card>
  );
}
