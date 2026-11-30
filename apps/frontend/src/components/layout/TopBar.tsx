import { Menu, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Logo } from '@/components/ui';

/**
 * The strip above the page on a phone, where the rail is a drawer: a way into
 * it, the brand, and search. From `md` up there is no top bar at all — the
 * rail carries the brand, search and the session controls, as in FleetSight,
 * and the page starts at the top of the window.
 */

interface TopBarProps {
  onOpenMenu: () => void;
  onOpenSearch: () => void;
}

export function TopBar({ onOpenMenu, onOpenSearch }: TopBarProps) {
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-20 flex shrink-0 items-center gap-2 border-b border-border bg-card px-3 pb-2 pt-[calc(0.5rem+var(--safe-top))] md:hidden">
      <Button variant="ghost" size="icon" onClick={onOpenMenu} aria-label={t('nav.openMenu')}>
        <Menu />
      </Button>
      <Logo size="sm" />
      <span className="flex-1 text-sm font-semibold text-foreground">{t('common.brand')}</span>
      <Button variant="ghost" size="icon" onClick={onOpenSearch} aria-label={t('command.title')}>
        <Search />
      </Button>
    </header>
  );
}
