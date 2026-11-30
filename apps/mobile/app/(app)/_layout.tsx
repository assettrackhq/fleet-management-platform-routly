import { Redirect } from 'expo-router';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { useTranslation } from 'react-i18next';
import { usePalette } from '@/design/usePalette';
import { useUnreadCount } from '@/hooks';
import { useAuth, useTheme } from '@/providers';

/**
 * The four places this app goes.
 *
 * Named for the question each one answers rather than for the records it
 * holds: Live is where everything is now, Timeline is what happened and in
 * what order, Reports is what it adds up to. The three are not Fleet, Trips
 * and Insights — a list of vehicles, a list of trips, and a word for a screen
 * whose contents nobody could predict. A trip is one of nineteen things a
 * vehicle does, and a tab named after it has nowhere to put the other
 * eighteen; that is what the Timeline is for.
 *
 * These are the platform's own tabs — a real `UITabBarController` — rather than
 * a bar drawn in JavaScript. That is worth more than it sounds. It brings the
 * system's material and its behaviour on iOS 26: the bar minimises as the fleet
 * list is scrolled and comes back on the way up, it uses SF Symbols that shift
 * to their filled variant on selection, and it sits over the map with the same
 * glass every other application on the phone uses. A hand-drawn bar would
 * approximate the look with a blur view and get the behaviour wrong,
 * because the behaviour is not something a stylesheet can hold.
 *
 * Each tab names two icons: an SF Symbol for iOS and the Material equivalent
 * for Android, which has no SF Symbols and would otherwise draw four labels
 * with nothing above them. The pair is chosen for what it means rather than
 * for looking alike — Android's own map and timeline glyphs are what an
 * Android reader recognises. Only iOS gets a second, filled glyph for the
 * selected tab: a Material navigation bar shows selection with a tinted pill
 * behind the icon instead, and swapping the glyph as well would be saying it
 * twice.
 *
 * The unread alert count rides on the Live tab, which is where alerts live.
 */
export default function AppLayout() {
  const { isDark } = useTheme();
  const palette = usePalette();
  const { t } = useTranslation();
  const { isAuthenticated, isLoading } = useAuth();
  const { data: unread } = useUnreadCount();

  // Gate the authenticated app: send unauthenticated users to the login screen.
  if (!isLoading && !isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  const unreadCount = unread?.count ?? 0;

  return (
    <NativeTabs
      // The accent, as FleetSight marks the screen you are on in its rail.
      tintColor={palette.accent}
      // iOS 26: the bar gets out of the way while reading and returns on the
      // way back up. Older versions ignore it, and so does Android — where the
      // bar is Material's, drawn by the platform from `tintColor` and the
      // system theme rather than from a blur effect.
      minimizeBehavior="onScrollDown"
      blurEffect={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
      badgeBackgroundColor={palette.danger}
    >
      <NativeTabs.Trigger name="live">
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
        <NativeTabs.Trigger.Label>{t('tabs.live')}</NativeTabs.Trigger.Label>
        {unreadCount > 0 && (
          <NativeTabs.Trigger.Badge>{String(unreadCount)}</NativeTabs.Trigger.Badge>
        )}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="(timeline)">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'list.bullet.rectangle', selected: 'list.bullet.rectangle.fill' }}
          md="timeline"
        />
        <NativeTabs.Trigger.Label>{t('tabs.timeline')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="(reports)">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }}
          md="bar_chart"
        />
        <NativeTabs.Trigger.Label>{t('tabs.reports')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="(settings)">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'gearshape', selected: 'gearshape.fill' }}
          md="settings"
        />
        <NativeTabs.Trigger.Label>{t('tabs.settings')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
