import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Link } from '@tanstack/react-router';
import { ChevronsUpDown, Download, LogOut, Settings, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { UserAvatar } from '@/components/auth/UserProfile';
import { useSignOut } from '@/components/auth/useSignOut';
import { useAuth } from '@/hooks/useAuth';
import { useAppInstallPrompt } from '@/hooks/useInstallPrompt';
import { canSignOut } from '@/lib/authMode';
import { cn } from '@/lib/utils';

/**
 * Who you are signed in as, and the three things you do with that: your
 * profile, the settings, and leaving.
 *
 * It sits at the foot of the rail rather than in the top bar, so identity and
 * navigation stay together and the top bar is free for the page itself.
 */

const ITEM =
  'flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground ' +
  'outline-hidden hover:bg-muted hover:text-foreground focus-visible:bg-muted';

interface SidebarUserProps {
  isCollapsed: boolean;
  onNavigate?: () => void;
}

export function SidebarUser({ isCollapsed, onNavigate }: SidebarUserProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const signOut = useSignOut();
  const install = useAppInstallPrompt();
  const name = user?.name || t('nav.account');

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          title={isCollapsed ? name : undefined}
          aria-label={name}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left transition-colors',
            'hover:bg-sidebar-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2',
            isCollapsed && 'justify-center'
          )}
        >
          <UserAvatar size="sm" />
          {!isCollapsed && (
            <>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-semibold text-sidebar-foreground">
                  {name}
                </span>
                <span className="block truncate text-2xs text-muted-foreground">{user?.email}</span>
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </>
          )}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="z-50 min-w-[220px] rounded-lg border border-border bg-popover p-1 shadow-medium"
          side="top"
          align="start"
          sideOffset={8}
        >
          <div className="mb-1 border-b border-border px-3 py-2">
            <p className="truncate text-sm font-medium text-foreground">{name}</p>
            <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
          </div>

          <DropdownMenu.Item asChild>
            <Link to="/dashboard/profile" onClick={onNavigate} className={ITEM}>
              <User className="h-4 w-4" />
              {t('nav.profile')}
            </Link>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild>
            <Link to="/dashboard/settings" onClick={onNavigate} className={ITEM}>
              <Settings className="h-4 w-4" />
              {t('nav.settings')}
            </Link>
          </DropdownMenu.Item>

          {!install.installed && install.platform !== 'none' && (
            <DropdownMenu.Item onSelect={install.requestInstall} className={cn(ITEM, 'min-h-11')}>
              <Download aria-hidden="true" className="h-4 w-4" />
              {t('nav.installApp')}
            </DropdownMenu.Item>
          )}

          {canSignOut && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-border" />

              <DropdownMenu.Item
                onSelect={signOut}
                className={cn(
                  ITEM,
                  'text-destructive hover:bg-destructive/10 hover:text-destructive'
                )}
              >
                <LogOut className="h-4 w-4" />
                {t('nav.signOut')}
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
