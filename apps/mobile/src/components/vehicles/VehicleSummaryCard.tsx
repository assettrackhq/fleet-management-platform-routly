import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import { callPhone } from '@/lib/contact';
import { formatRelativeTime } from '@/lib/format';
import { hasFix, vehicleCaption, vehicleStatus } from '@/lib/vehicle';
import { Text, View } from '@/tw';
import type { Vehicle } from '@/types';
import { VehicleStatusBadge } from './VehicleStatus';

/**
 * The header of the vehicle screen: what it is, where it is, who drives it.
 *
 * Nothing reverse-geocodes yet, so the position is shown as coordinates rather
 * than an address the API does not send.
 */

interface VehicleSummaryCardProps {
  vehicle: Vehicle;
  formatSpeed: (kmh: number) => string;
}

export function VehicleSummaryCard({ vehicle, formatSpeed }: VehicleSummaryCardProps) {
  const palette = usePalette();
  const { t } = useTranslation();
  const status = vehicleStatus(vehicle);
  const position = vehicle.lastPosition;

  return (
    <>
      <Card className="mb-4">
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center">
            <View className="mr-4 h-14 w-14 items-center justify-center rounded-card bg-surface-100 dark:bg-surface-800">
              <Ionicons name="car" size={28} color={palette.textSecondary} />
            </View>
            <View className="flex-1">
              <Text className="text-headline font-semibold text-surface-900 dark:text-surface-100">
                {vehicle.name}
              </Text>
              <Text className="text-subhead text-surface-500 dark:text-surface-400">
                {vehicleCaption(vehicle, vehicle.name)}
              </Text>
            </View>
          </View>
          <VehicleStatusBadge status={status} assetClass={vehicle.assetClass} />
        </View>

        {position && (
          <View className="mb-3 flex-row items-center">
            <Ionicons name="time-outline" size={16} color={palette.textSecondary} />
            <Text className="ml-2 text-subhead text-surface-600 dark:text-surface-400">
              Last reported {formatRelativeTime(position.timestamp)}
            </Text>
          </View>
        )}

        {hasFix(position) && (
          <View className="mb-3 flex-row items-start">
            <Ionicons name="location-outline" size={16} color={palette.textSecondary} />
            <Text className="ml-2 flex-1 text-subhead text-surface-600 dark:text-surface-400">
              {position.lat.toFixed(5)}, {position.lon.toFixed(5)}
            </Text>
          </View>
        )}

        {status === 'moving' && position?.speed ? (
          <View className="flex-row items-center">
            <Ionicons name="speedometer-outline" size={16} color={palette.success} />
            <Text className="ml-2 text-subhead font-medium text-success-600 dark:text-success-400">
              {formatSpeed(position.speed)}
            </Text>
          </View>
        ) : null}
      </Card>

      {vehicle.driver && (
        <Card className="mb-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <View className="mr-3 h-12 w-12 items-center justify-center rounded-full bg-surface-200 dark:bg-surface-800">
                <Text className="text-headline font-semibold text-surface-600 dark:text-surface-300">
                  {vehicle.driver.name?.[0]?.toUpperCase() ?? '?'}
                </Text>
              </View>
              <View>
                <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
                  {vehicle.driver.name}
                </Text>
                <Text className="text-subhead text-surface-500 dark:text-surface-400">
                  {t('driver.title')}
                </Text>
              </View>
            </View>

            {vehicle.driver.phone && (
              <Button
                variant="secondary"
                size="icon"
                onPress={() => callPhone(vehicle.driver!.phone!)}
              >
                <Ionicons name="call" size={20} color={palette.accent} />
              </Button>
            )}
          </View>
        </Card>
      )}
    </>
  );
}
