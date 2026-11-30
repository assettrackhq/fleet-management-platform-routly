import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, Layers } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUpdateUserPreferences, useUserPreferences } from '@/hooks/useUserPreferences';
import type { MapStylePreference } from '@/lib/mapStyle';
import { cn } from '@/lib/utils';

/**
 * The basemap, chosen on the map itself.
 *
 * It was reachable only through Settings → Appearance, two pages away from the
 * map it changes — so trying a satellite view meant leaving the map, changing a
 * setting and coming back. The choice is still the same stored preference, so
 * every map in the app follows it.
 */

/** Order only; the words come from the locale files. */
const OPTIONS: MapStylePreference[] = ['auto', 'light', 'dark', 'satellite'];

export function MapStyleSwitcher({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { data: prefs } = useUserPreferences();
  const updatePreferences = useUpdateUserPreferences();
  const current = (prefs?.mapStyle as MapStylePreference | undefined) ?? 'auto';

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          title={t('map.style')}
          aria-label={t('map.style')}
          className={cn(
            'flex size-control-sm items-center justify-center rounded-md border border-border',
            'bg-background/85 text-muted-foreground shadow-xs backdrop-blur-sm transition-colors',
            'hover:bg-secondary hover:text-foreground',
            'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
            className
          )}
        >
          <Layers className="size-3.5" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-44 rounded-lg border border-border bg-popover p-1 shadow-medium"
        >
          {OPTIONS.map((option) => (
            <DropdownMenu.Item
              key={option}
              onSelect={() => updatePreferences.mutate({ mapStyle: option })}
              className={cn(
                'flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-xs outline-hidden',
                'text-muted-foreground hover:bg-secondary hover:text-foreground',
                current === option && 'text-foreground'
              )}
            >
              <Check
                className={cn(
                  'mt-0.5 h-3.5 w-3.5 shrink-0',
                  current === option ? 'text-accent' : 'opacity-0'
                )}
              />
              <span className="flex flex-col">
                <span>{t(`map.${option}`)}</span>
                <span className="text-xs text-muted-foreground">{t(`map.${option}Hint`)}</span>
              </span>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
