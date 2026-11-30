import { useTranslation } from 'react-i18next';
import { HeaderButton, ScreenHeader } from '@/components/ui';

/**
 * The three things that can be done to the map without leaving it.
 *
 * They float over the map rather than sitting in a bar above it, because the
 * map is the screen — see `ScreenHeader`. On a tablet the map is only part of
 * the screen and they float over that part instead.
 */

interface FleetMapControlsProps {
  onLocate: () => void;
  areZonesShown: boolean;
  onToggleZones: () => void;
  unreadCount: number;
  onOpenAlerts: () => void;
}

export function FleetMapControls({
  onLocate,
  areZonesShown,
  onToggleZones,
  unreadCount,
  onOpenAlerts,
}: FleetMapControlsProps) {
  const { t } = useTranslation();

  return (
    <ScreenHeader
      floating
      right={
        <>
          <HeaderButton
            floating
            icon="locate-outline"
            label={t('fleet.myLocation')}
            onPress={onLocate}
          />
          <HeaderButton
            floating
            icon={areZonesShown ? 'layers' : 'layers-outline'}
            label={areZonesShown ? t('fleet.hideZones') : t('fleet.showZones')}
            onPress={onToggleZones}
          />
          <HeaderButton
            floating
            icon="notifications-outline"
            label={t('fleet.alerts')}
            badged={unreadCount > 0}
            onPress={onOpenAlerts}
          />
        </>
      }
    />
  );
}
