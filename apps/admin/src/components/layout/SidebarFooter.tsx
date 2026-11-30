import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  cn,
  MENU_CONTENT,
  MENU_ITEM_DESTRUCTIVE,
  MENU_SEPARATOR,
  NAV_GLYPH,
  NAV_ROW,
  navRowState,
} from '@routly/ui';
import { ChevronsUpDown, LogOut, SunMoon, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';

/**
 * The foot of the rail: the appearance, and who you are signed in as.
 *
 * Both sit here rather than in a bar above the page — a strip the console would
 * have and the product does not, which is the first thing you notice moving
 * between them.
 * Identity belongs with the navigation, and the page then starts at the top of
 * the window in both applications.
 */
export function SidebarFooter() {
  const { resolvedTheme, setTheme } = useTheme();
  const { user, logout } = useAuth();
  const name = user?.name || user?.email || 'Account';
  const row = cn(NAV_ROW, 'gap-2.5', navRowState(false));

  return (
    <div className="shrink-0 border-t border-sidebar-border p-2">
      <button
        type="button"
        onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
        className={row}
      >
        <SunMoon className={cn(NAV_GLYPH, 'group-hover:rotate-45')} />
        <span className="flex-1 truncate text-left">Appearance</span>
        <span className="text-2xs text-muted-foreground">
          {resolvedTheme === 'dark' ? 'Dark' : 'Light'}
        </span>
      </button>

      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button type="button" aria-label={name} className={cn(row, 'mt-1 text-left')}>
            {user?.picture ? (
              <img src={user.picture} alt="" className="size-8 shrink-0 rounded-full" />
            ) : (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary">
                <User className="size-4 text-muted-foreground" />
              </span>
            )}
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-semibold text-sidebar-foreground">
                {name}
              </span>
              <span className="block truncate text-2xs text-muted-foreground">{user?.email}</span>
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            side="top"
            align="start"
            sideOffset={8}
            className={cn(MENU_CONTENT, 'w-56')}
          >
            <DropdownMenu.Label className="px-3 py-2">
              <p className="truncate text-sm font-medium text-foreground">{name}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </DropdownMenu.Label>
            <DropdownMenu.Separator className={MENU_SEPARATOR} />
            <DropdownMenu.Item onSelect={() => logout()} className={MENU_ITEM_DESTRUCTIVE}>
              <LogOut className="size-4" />
              Log out
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}
