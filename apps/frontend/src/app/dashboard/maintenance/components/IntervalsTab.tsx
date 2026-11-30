import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  EmptyState,
  SearchInput,
  SegmentedControl,
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { useVehicles } from '@/hooks';
import type { MaintenancePlanView, MaintenanceStatus } from '@/lib/api';
import { GroupFilter } from '../../components/GroupFilter';
import { MaintenanceError } from './MaintenanceError';
import { PlanRow } from './PlanRow';

type IntervalFilter = 'ALL' | MaintenanceStatus;

interface IntervalsTabProps {
  plans: MaintenancePlanView[];
  /** The whole fleet: counters read this, not the filtered rows. */
  allPlans: MaintenancePlanView[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  canEdit: boolean;
  filter: IntervalFilter;
  onFilter: (filter: IntervalFilter) => void;
  onComplete: (plan: MaintenancePlanView) => void;
  onEdit: (plan: MaintenancePlanView) => void;
  onDelete: (plan: MaintenancePlanView) => void;
  /** One vehicle's plans: no machine search, group filter or vehicle column. */
  singleVehicle?: boolean;
}

/**
 * Every plan with its clocks: a standing filter, a machine search and a group
 * filter above rows that show each leg's bar. Counters come from the full
 * list — filtering first and then counting the filter is how a fleet with ten
 * overdue plans shows a badge saying two.
 */
export function IntervalsTab({
  plans,
  allPlans,
  isLoading,
  isError,
  onRetry,
  canEdit,
  filter,
  onFilter,
  onComplete,
  onEdit,
  onDelete,
  singleVehicle = false,
}: IntervalsTabProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [groupId, setGroupId] = useState('all');
  const { data: vehicles } = useVehicles({ limit: 200 }, { enabled: !singleVehicle });

  const groupOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const vehicle of vehicles?.data ?? []) {
      if (vehicle.groupId) map.set(vehicle.id, vehicle.groupId);
    }
    return map;
  }, [vehicles]);

  const counts = useMemo(() => {
    const result: Record<MaintenanceStatus, number> = { OK: 0, DUE_SOON: 0, OVERDUE: 0 };
    // A disabled plan has no standing to count: it is listed, not tallied.
    for (const plan of allPlans) if (plan.isEnabled) result[plan.status] += 1;
    return result;
  }, [allPlans]);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return plans.filter((plan) => {
      if (groupId !== 'all' && groupOf.get(plan.vehicleId) !== groupId) return false;
      if (!needle) return true;
      const haystack =
        `${plan.name} ${plan.vehicle.name} ${plan.vehicle.plateNumber}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [plans, search, groupId, groupOf]);

  const options = [
    { value: 'ALL' as const, label: `${t('common.all')} (${allPlans.length})` },
    { value: 'DUE_SOON' as const, label: `${t('maintenance.dueSoonCount')} (${counts.DUE_SOON})` },
    { value: 'OVERDUE' as const, label: `${t('maintenance.overdue')} (${counts.OVERDUE})` },
    { value: 'OK' as const, label: `${t('maintenance.okCount')} (${counts.OK})` },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* Wraps instead of squeezing: the search keeps at least 18rem, so on a
          tablet it drops under the status toggle rather than cutting "Overdue". */}
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          options={options}
          value={filter}
          onChange={onFilter}
          stretch={false}
          aria-label={t('maintenance.filterLabel')}
          className="max-w-full"
        />
        {!singleVehicle && (
          <div className="flex min-w-0 flex-1 basis-72 flex-col gap-2 sm:flex-row">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder={t('maintenance.searchVehicles')}
              className="sm:max-w-64"
            />
            <GroupFilter value={groupId} onChange={setGroupId} />
          </div>
        )}
      </div>

      {isError ? (
        <MaintenanceError onRetry={onRetry} />
      ) : !isLoading && rows.length === 0 ? (
        <Card className="gap-0">
          <EmptyState title={t('maintenance.empty')} />
        </Card>
      ) : (
        <Card className="gap-0 overflow-hidden md:flex md:min-h-0 md:flex-1">
          <Table stickyHeader containerClassName="md:min-h-0 md:flex-1">
            <TableHeader>
              <TableRow className="border-b border-border bg-muted/50">
                <TableHead>{t('maintenance.service')}</TableHead>
                {!singleVehicle && <TableHead>{t('common.vehicle')}</TableHead>}
                <TableHead>{t('maintenance.due')}</TableHead>
                <TableHead>{t('maintenance.legsTitle')}</TableHead>
                <TableHead>{t('maintenance.lastService')}</TableHead>
                <TableHead className="text-right">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((plan) => (
                <PlanRow
                  key={plan.id}
                  plan={plan}
                  canEdit={canEdit}
                  singleVehicle={singleVehicle}
                  onComplete={onComplete}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
