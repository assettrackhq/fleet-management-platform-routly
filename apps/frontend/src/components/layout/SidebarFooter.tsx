import { NAV_GLYPH, NAV_ROW, navLabel, navRowLayout, navRowState } from '@routly/ui';
import { Bell, Languages, SunMoon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { NotificationDropdown } from '@/components/layout/NotificationDropdown';
import { useUnreadCount } from '@/hooks';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/utils';
import { SidebarUser } from './SidebarUser';

/**
 * The foot of the rail, as FleetSight draws it: session controls as rows with
 * their value on the right — notifications with the unread count, the
 * interface language, the light or dark appearance — and the account last.
 */

interface SidebarFooterProps {
  isCollapsed: boolean;
  onNavigate?: () => void;
}

export function SidebarFooter({ isCollapsed, onNavigate }: SidebarFooterProps) {
  const { t, i18n } = useTranslation();
  const { resolvedTheme, setTheme } = useTheme();
  const { data: unreadData } = useUnreadCount();
  const unread = unreadData?.count ?? 0;
  const language = i18n.language?.split('-')[0] ?? 'ru';
  const row = cn(NAV_ROW, navRowLayout(isCollapsed), navRowState(false));
  const side = isCollapsed ? 'right' : 'top';

  return (
    <div className="shrink-0 border-t border-sidebar-border p-2">
      <NotificationDropdown
        side={side}
        align="start"
        trigger={
          <button
            type="button"
            className={row}
            title={isCollapsed ? t('fleet.notifications') : undefined}
            aria-label={
              unread > 0
                ? t('fleet.openNotificationsUnread', { count: unread })
                : t('fleet.openNotifications')
            }
          >
            <span className="relative shrink-0">
              <Bell className={NAV_GLYPH} />
              {unread > 0 && isCollapsed ? (
                <span className="absolute -top-1 -right-1 flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent/70" />
                  <span className="relative inline-flex size-2 rounded-full bg-accent" />
                </span>
              ) : null}
            </span>
            <span className={navLabel(isCollapsed, isCollapsed ? undefined : 'flex-1 text-left')}>
              {t('fleet.notifications')}
            </span>
            {unread > 0 && !isCollapsed ? (
              <span className="rounded-md bg-accent px-1.5 py-0.5 text-2xs font-semibold text-accent-foreground">
                {unread > 99 ? '99+' : unread}
              </span>
            ) : null}
          </button>
        }
      />

      <LanguageSwitcher
        side={side}
        align="start"
        trigger={
          <button
            type="button"
            className={row}
            title={isCollapsed ? t('common.language') : undefined}
            aria-label={t('common.language')}
          >
            <Languages className={NAV_GLYPH} />
            <span className={navLabel(isCollapsed, isCollapsed ? undefined : 'flex-1 text-left')}>
              {t('common.language')}
            </span>
            <span className={navLabel(isCollapsed, 'text-2xs uppercase')}>{language}</span>
          </button>
        }
      />

      <button
        type="button"
        onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
        title={isCollapsed ? t('nav.appearance') : undefined}
        aria-label={t('nav.appearance')}
        className={row}
      >
        <SunMoon className={cn(NAV_GLYPH, 'group-hover:rotate-45')} />
        <span className={navLabel(isCollapsed, isCollapsed ? undefined : 'flex-1 text-left')}>
          {t('nav.appearance')}
        </span>
        <span className={navLabel(isCollapsed, 'text-2xs')}>
          {resolvedTheme === 'dark' ? t('nav.themeDark') : t('nav.themeLight')}
        </span>
      </button>

      <div className="mt-1">
        <SidebarUser isCollapsed={isCollapsed} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
