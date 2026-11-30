import { Bell, CheckCheck, Inbox, Loader2 } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TOP_BAR_BUTTON } from '@/components/layout';
import {
  Button,
  EmptyState,
  LoadingState,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui';
import { useMarkAllAsRead, useMarkAsRead, useNotifications, useUnreadCount } from '@/hooks';
import { cn } from '@/lib/utils';
import { NotificationItem } from './NotificationItem';

/**
 * The unread count, on the bell's shoulder rather than on the bell.
 *
 * It is not an 18x18 opaque disc at `top-1 right-1` of a 32px button: over
 * an icon that `Button`'s `[&_svg]:size-3.5` quietly shrinks to 12.9px, the
 * badge's box contains the icon's box on all four sides, so the control
 * renders as a bare red dot with no bell in it at all.
 *
 * The ring is the bar's own colour, which is what keeps the count legible where
 * it crosses the bell's strokes.
 *
 * A count badge is the one padded pill that is meant to be one — a circle for a
 * single digit, stretching only so "99+" fits, which is why `rounded-full` is
 * right here and a lozenge everywhere else.
 *
 * Out here rather than inline because the radius rule reads a JSX `className`
 * and a `biome-ignore` cannot be placed between attributes: inline, the
 * directive would have to sit above `<span`, and the rule reports the
 * `className` line, which is a line lower as soon as the tag takes a second
 * attribute. The exception is recorded in prose instead of in a directive that
 * silently stops covering what it names.
 */
const UNREAD_BADGE =
  'absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full ' +
  'bg-destructive px-1 text-2xs font-semibold text-destructive-foreground ring-2 ring-card';

interface NotificationDropdownProps {
  /** Replaces the bell — the rail opens the panel from a row of its own. */
  trigger?: ReactElement;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
}

export function NotificationDropdown({
  trigger,
  side = 'bottom',
  align = 'end',
}: NotificationDropdownProps = {}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const { data: unreadData } = useUnreadCount();
  const { data: notificationsData, isLoading, refetch } = useNotifications({ limit: 10 });
  const markAsRead = useMarkAsRead();
  const markAllAsRead = useMarkAllAsRead();

  const unreadCount = unreadData?.count ?? 0;
  const notifications = notificationsData?.data ?? [];

  const handleMarkAsRead = (id: string) => {
    markAsRead.mutate(id);
  };

  const handleMarkAllAsRead = () => {
    markAllAsRead.mutate(undefined, {
      onSuccess: () => {
        refetch();
      },
    });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger ?? (
          <button
            type="button"
            className={cn(TOP_BAR_BUTTON, 'relative')}
            aria-label={
              unreadCount > 0
                ? t('fleet.openNotificationsUnread', { count: unreadCount })
                : t('fleet.openNotifications')
            }
            title={t('fleet.notifications')}
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span aria-hidden="true" className={UNREAD_BADGE}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        )}
      </PopoverTrigger>

      <PopoverContent
        className="max-h-[480px] w-[380px] overflow-hidden"
        sideOffset={8}
        side={side}
        align={align}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h3 className="text-sm font-semibold text-foreground">{t('fleet.notifications')}</h3>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              disabled={markAllAsRead.isPending}
              className={cn(
                'flex items-center gap-1.5 text-xs font-medium text-accent hover:underline transition-colors',
                markAllAsRead.isPending && 'opacity-50 cursor-not-allowed'
              )}
            >
              {markAllAsRead.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCheck className="w-3.5 h-3.5" />
              )}
              {t('fleet.markAllRead')}
            </button>
          )}
        </div>

        <div className="max-h-[360px] overflow-y-auto">
          {isLoading ? (
            <LoadingState label={t('common.loading')} className="min-h-0 py-12" />
          ) : notifications.length === 0 ? (
            <EmptyState
              icon={Inbox}
              title={t('fleet.noNotifications')}
              description={t('fleet.allCaughtUp')}
            />
          ) : (
            <div className="divide-y divide-border">
              {notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onMarkRead={handleMarkAsRead}
                  onClick={() => setOpen(false)}
                />
              ))}
            </div>
          )}
        </div>

        {notifications.length > 0 && (
          <div className="px-4 py-2 border-t border-border">
            <Button variant="ghost" className="w-full" onClick={() => setOpen(false)}>
              {t('fleet.viewAllNotifications')}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
