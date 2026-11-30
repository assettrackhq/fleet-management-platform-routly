import Ionicons from '@expo/vector-icons/Ionicons';
import { onlineManager } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '@/design/usePalette';
import { Text, View } from '@/tw';
import { AnimatedView, FadeIn, FadeOut } from '@/tw/animated';

/**
 * A line saying that what is on screen is not current.
 *
 * The app caches its last answers to disk, so a phone in a dead spot opens on
 * the fleet as it was rather than on nothing. That is only an improvement if
 * the reader knows: a map of positions is a claim about where things are
 * *now*, and twenty-minute-old positions presented as live is worse than an
 * empty screen. Hence a bar rather than a quiet degradation.
 *
 * It reads `onlineManager`, which the query provider wires to the device's own
 * network state, so it agrees with whether requests are actually being made.
 */
export function OfflineBanner() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const palette = usePalette();
  const [isOnline, setIsOnline] = useState(() => onlineManager.isOnline());

  useEffect(() => onlineManager.subscribe(setIsOnline), []);

  if (isOnline) return null;

  return (
    // The animation and the classes are on separate views on purpose:
    // NativeWind writes `className` onto `style`, which is the prop Reanimated
    // drives, and a view given both keeps only the animated one — this banner
    // was drawing with no background and no position at all.
    <AnimatedView
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
      style={{ position: 'absolute', left: 0, right: 0, top: 0, zIndex: 50 }}
      pointerEvents="none"
      accessibilityRole="alert"
    >
      <View
        className="flex-row items-center justify-center bg-surface-900 px-4 pb-2 dark:bg-surface-100"
        style={{ paddingTop: insets.top + 6 }}
      >
        <Ionicons name="cloud-offline-outline" size={15} color={palette.onInk} />
        <Text className="ml-2 text-footnote font-medium text-white dark:text-surface-900">
          {t('common.offline')}
        </Text>
      </View>
    </AnimatedView>
  );
}
