import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { NAV_GLYPH, NAV_ROW, navRowLayout, navRowState } from '@routly/ui';
import { Link } from '@tanstack/react-router';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { NavEntry } from '@/components/layout/navItems';
import { MENU_CONTENT, MENU_ITEM } from '@/components/ui';
import { cn } from '@/lib/utils';

interface SidebarSetupFlyoutProps {
  icon: LucideIcon;
  entries: NavEntry[];
  isActive: (entry: NavEntry) => boolean;
  onNavigate?: () => void;
}

/**
 * Setup on the icon rail: one glyph that opens its destinations to the side.
 * Listing every setup screen as a bare icon made the rail twice as long, and a
 * column of ten unlabelled glyphs reads as nothing in particular.
 */
export function SidebarSetupFlyout({
  icon: Icon,
  entries,
  isActive,
  onNavigate,
}: SidebarSetupFlyoutProps) {
  const { t } = useTranslation();
  const label = t('nav.setup');
  const isInside = entries.some(isActive);

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={label}
        title={label}
        className={cn(NAV_ROW, navRowLayout(true), navRowState(isInside))}
      >
        <Icon className={cn(NAV_GLYPH, isInside && 'scale-110')} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="right" align="start" sideOffset={8} className={MENU_CONTENT}>
          <DropdownMenu.Label className="px-3 py-1.5 text-2xs font-medium text-muted-foreground">
            {label}
          </DropdownMenu.Label>
          {entries.map((entry) => {
            const EntryIcon = entry.icon;
            const active = isActive(entry);
            return (
              <DropdownMenu.Item key={entry.to} asChild className={MENU_ITEM}>
                <Link
                  to={entry.to}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn('pointer-coarse:min-h-11', active && 'bg-muted font-medium')}
                >
                  <EntryIcon className="size-4 shrink-0 text-muted-foreground" />
                  {t(`nav.${entry.labelKey}` as never)}
                </Link>
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
