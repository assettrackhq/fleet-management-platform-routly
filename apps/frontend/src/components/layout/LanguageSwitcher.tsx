import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, Languages } from 'lucide-react';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, MENU_CONTENT, MENU_ITEM } from '@/components/ui';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { cn } from '@/lib/utils';

/** Lets a customer switch interface language; the choice is remembered. */
export function LanguageSwitcher({
  trigger,
  side = 'bottom',
  align = 'end',
}: {
  /** Replaces the button — the rail opens the menu from a row of its own. */
  trigger?: ReactElement;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
} = {}) {
  const { i18n, t } = useTranslation();
  // i18n.language can be a regional variant ("ru-RU"); compare on the base tag.
  const current = i18n.language?.split('-')[0] ?? 'ru';

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        {trigger ?? (
          <Button
            variant="ghost"
            className="flex items-center gap-1.5"
            aria-label={t('common.language')}
          >
            <Languages className="w-4 h-4" />
            <span className="uppercase">{current}</span>
          </Button>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={side}
          align={align}
          sideOffset={4}
          className={cn(MENU_CONTENT, 'min-w-[160px]')}
        >
          {SUPPORTED_LANGUAGES.map(({ code, label }) => (
            <DropdownMenu.Item
              key={code}
              onSelect={() => void i18n.changeLanguage(code)}
              className={cn(MENU_ITEM, 'justify-between')}
            >
              {label}
              {current === code ? <Check className="w-4 h-4" /> : null}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
