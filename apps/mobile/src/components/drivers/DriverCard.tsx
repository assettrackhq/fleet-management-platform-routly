import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, PressableCard, StatusDot } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import { expiryTone } from '@/lib/maintenance';
import { vehicleCaption } from '@/lib/vehicle';
import { Text, View } from '@/tw';
import type { Driver, VehicleStatus } from '@/types';

/**
 * One driver in the roster.
 *
 * The vehicle they are in is the headline under their name, because on this
 * screen "who" is really being asked as "who is out in what". A driver with no
 * vehicle assigned is not an error state and is not greyed out — plenty of a
 * fleet is off shift at any hour.
 *
 * The status dot is passed in rather than derived: the driver endpoint returns
 * an assigned vehicle as an id, a name and a plate, with no position on it. The
 * fleet screen already holds every vehicle's position, so it hands down the
 * answer instead of this card asking for it again.
 */

interface DriverCardProps {
  driver: Driver;
  /** The assigned vehicle's live status, when the caller knows it. */
  status?: VehicleStatus;
  /** Given the driver so the caller's handler can stay one function. */
  onPress?: (driver: Driver) => void;
}

function DriverCardRow({ driver, status, onPress }: DriverCardProps) {
  const palette = usePalette();
  const { t } = useTranslation();
  const vehicle = driver.vehicles?.[0];
  const initial = (driver.name?.[0] ?? '?').toUpperCase();
  // The row stays quiet about a healthy licence: only an expired or expiring
  // one earns a badge, in the same bands as the driver screen.
  const licenceTone = expiryTone(driver.licenseExpiry);

  return (
    <PressableCard className="mb-3" onPress={onPress && (() => onPress(driver))}>
      <View className="flex-row items-center">
        <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-surface-100 dark:bg-surface-800">
          <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
            {initial}
          </Text>
        </View>

        <View className="flex-1">
          <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
            {driver.name}
          </Text>

          {vehicle ? (
            <View className="mt-0.5 flex-row items-center">
              {status && <StatusDot status={status} size="sm" className="mr-1.5" />}
              <Text
                className="flex-1 text-footnote text-surface-500 dark:text-surface-400"
                numberOfLines={1}
              >
                {vehicleCaption(vehicle)}
              </Text>
            </View>
          ) : (
            <Text className="mt-0.5 text-footnote text-surface-500 dark:text-surface-400">
              {t('fleet.noVehicleAssigned')}
            </Text>
          )}
          {licenceTone && (
            <View className="mt-1.5 self-start">
              <Badge
                size="sm"
                variant={licenceTone}
                label={t(
                  licenceTone === 'danger'
                    ? 'maintenance.documents.expired'
                    : 'maintenance.documents.expiring'
                )}
              />
            </View>
          )}
        </View>

        {driver.phone && <Ionicons name="call-outline" size={18} color={palette.accent} />}
      </View>
    </PressableCard>
  );
}

/**
 * Rows are the only thing in this app rendered by the dozen, so they are the
 * only thing worth memoising. Without it a keystroke in a search field
 * re-renders every visible card, none of whose data changed.
 */
export const DriverCard = memo(DriverCardRow);
