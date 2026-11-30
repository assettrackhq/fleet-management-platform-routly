import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterChips, type FilterOption, Segmented, type SegmentOption } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import * as haptics from '@/lib/haptics';
import { VehicleStatusColors } from '@/lib/vehicle';
import { Pressable, View } from '@/tw';
import type { VehicleStatus } from '@/types';
import { useFleetSearchInput } from './FleetSurface';

/**
 * What sits above the list inside the fleet sheet.
 *
 * The segment swaps what is being listed; the chips below it narrow that list.
 * Two different jobs, so two different controls — see `Segmented`.
 *
 * The status chips belong to vehicles and are not drawn for drivers, where
 * they would be filtering by a property the rows do not have.
 *
 * Groups sit behind a button beside the search field rather than in a row of
 * their own. A fleet can have twenty of them, most people work with one, and a
 * fourth row here would cost every reader the height that four status
 * tiles would — which is the thing this header is kept short to avoid.
 *
 * Which text field the search box is depends on what this header is standing
 * on: inside a sheet it has to be the sheet's own, or focusing it raises the
 * keyboard over it because nothing tells the sheet to move. See
 * `FleetSurface`.
 */

export type FleetMode = 'vehicles' | 'drivers';

const ORDER: VehicleStatus[] = ['moving', 'idle', 'parked', 'offline'];

type StatusFilter = VehicleStatus | 'all';

interface FleetSheetHeaderProps {
  mode: FleetMode;
  onModeChange: (mode: FleetMode) => void;
  counts: Record<VehicleStatus, number>;
  statusFilter?: VehicleStatus;
  onStatusChange: (status: VehicleStatus | undefined) => void;
  search: string;
  onSearchChange: (value: string) => void;
  total: number;
  /** Omitted, or a single group, means the button is not worth drawing. */
  hasGroups?: boolean;
  isGroupFiltered?: boolean;
  onOpenGroups?: () => void;
}

export function FleetSheetHeader({
  mode,
  onModeChange,
  counts,
  statusFilter,
  onStatusChange,
  search,
  onSearchChange,
  total,
  hasGroups,
  isGroupFiltered,
  onOpenGroups,
}: FleetSheetHeaderProps) {
  const palette = usePalette();
  const { t } = useTranslation();
  const SearchInput = useFleetSearchInput();
  const modes = useMemo<Array<SegmentOption<FleetMode>>>(
    () => [
      { value: 'vehicles', label: t('fleet.vehicles') },
      { value: 'drivers', label: t('fleet.drivers') },
    ],
    [t]
  );

  const options = useMemo<Array<FilterOption<StatusFilter>>>(
    () => [
      { value: 'all', label: t('common.all'), count: total },
      ...ORDER.map((status) => ({
        value: status,
        label: t(`status.${status}`),
        count: counts[status],
        dot: VehicleStatusColors[status],
      })),
    ],
    [counts, total, t]
  );

  return (
    <View className="-mx-4 pb-1">
      <View className="px-4 pb-3">
        <Segmented
          options={modes}
          selected={mode}
          onChange={onModeChange}
          label={t('fleet.showVehiclesOrDrivers')}
        />
      </View>

      {mode === 'vehicles' && (
        <FilterChips
          options={options}
          selected={statusFilter ?? 'all'}
          onChange={(value) => onStatusChange(value === 'all' ? undefined : value)}
          label={t('fleet.filterByStatus')}
        />
      )}

      <View className={`flex-row items-center gap-2 px-4 ${mode === 'vehicles' ? 'pt-3' : ''}`}>
        <SearchInput
          className="min-h-[44px] flex-1 rounded-full bg-surface-100 px-4 py-2 text-callout text-surface-900 dark:bg-surface-800 dark:text-surface-100"
          value={search}
          onChangeText={onSearchChange}
          placeholder={mode === 'vehicles' ? t('fleet.searchVehicles') : t('fleet.searchDrivers')}
          placeholderTextColor={palette.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel={
            mode === 'vehicles' ? t('fleet.searchVehicles') : t('fleet.searchDrivers')
          }
        />

        {mode === 'vehicles' && hasGroups && (
          <Pressable
            className={`h-11 w-11 items-center justify-center rounded-full border active:opacity-70 ${
              isGroupFiltered
                ? 'border-surface-900 bg-surface-900 dark:border-surface-100 dark:bg-surface-100'
                : 'border-surface-200 bg-white dark:border-surface-750 dark:bg-surface-850'
            }`}
            onPress={() => {
              haptics.selection();
              onOpenGroups?.();
            }}
            accessibilityRole="button"
            accessibilityLabel={t('fleet.filterByGroup')}
            accessibilityState={{ selected: Boolean(isGroupFiltered) }}
          >
            <Ionicons
              name="funnel-outline"
              size={18}
              color={isGroupFiltered ? palette.onInk : palette.textSecondary}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}
