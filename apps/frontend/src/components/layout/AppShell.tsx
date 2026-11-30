import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CommandPalette, useCommandPalette } from '@/components/command';
import { useIsCompact } from '@/hooks/useMediaQuery';
import { BottomNav } from './BottomNav';
import { InstallBanner, InstallPromptProvider } from './InstallPrompt';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

/**
 * The frame every signed-in screen sits in.
 *
 * Before this, each page rendered the header itself — which is why Settings,
 * Profile and the vehicle page had no navigation at all: they simply forgot to.
 * Owning the chrome in one place is what makes that class of bug impossible
 * rather than merely fixed.
 */

const COLLAPSE_KEY = 'routly:sidebar-collapsed';

function useCollapsed() {
  const [isCollapsed, setIsCollapsed] = useState(
    () => globalThis.localStorage?.getItem(COLLAPSE_KEY) === '1'
  );

  useEffect(() => {
    globalThis.localStorage?.setItem(COLLAPSE_KEY, isCollapsed ? '1' : '0');
  }, [isCollapsed]);

  return [isCollapsed, () => setIsCollapsed((v) => !v)] as const;
}

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <InstallPromptProvider>
      <AppShellFrame>{children}</AppShellFrame>
    </InstallPromptProvider>
  );
}

function AppShellFrame({ children }: AppShellProps) {
  const { t } = useTranslation();
  const [isCollapsed, toggleCollapsed] = useCollapsed();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  // From `md` to `lg` the full rail would leave a page about 520px, so it stays
  // an icon rail there, and expanding it opens the drawer over the page instead.
  const isCompact = useIsCompact();
  const palette = useCommandPalette();
  const navigate = useNavigate();

  // The palette holds route paths as strings, since its three sources produce
  // them at runtime; the router's own types cannot follow that, so the cast
  // stops here rather than spreading into the result type.
  const goTo = useCallback(
    (to: string, params?: Record<string, string>) => {
      void navigate({ to, params } as never);
    },
    [navigate]
  );

  // A drawer that cannot be dismissed with Escape traps a keyboard user.
  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isDrawerOpen]);

  return (
    <div className="flex h-dvh overflow-hidden bg-background md:h-screen">
      <div className="hidden shrink-0 md:block">
        <Sidebar
          isCollapsed={isCollapsed || isCompact}
          onToggle={isCompact ? () => setIsDrawerOpen(true) : toggleCollapsed}
          onOpenSearch={palette.open}
        />
      </div>

      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-overlay/40"
            aria-label={t('nav.closeMenu')}
            onClick={() => setIsDrawerOpen(false)}
          />
          <div className="animate-slide-in-left absolute inset-y-0 left-0 w-sidebar shadow-lg">
            <Sidebar
              isCollapsed={false}
              isDrawer
              onOpenSearch={() => {
                setIsDrawerOpen(false);
                palette.open();
              }}
              onNavigate={() => setIsDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenMenu={() => setIsDrawerOpen(true)} onOpenSearch={palette.open} />
        <InstallBanner />
        {/* Pages own their scrolling — PageBody scrolls, the map fills the
            frame instead — but the frame scrolls too, as a floor. Without it a
            page that forgets simply loses everything below the fold, with no
            scrollbar to say so, which is exactly what happened to the vehicle
            page. Nothing double-scrolls: a page that handles its own scrolling
            is height-constrained and never overflows this. */}
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>

        {/* Below the scrolling area rather than floating over it: a bar that
            overlaps content hides the last row of every list, and every list
            here ends in something worth reading. */}
        <BottomNav onOpenMenu={() => setIsDrawerOpen(true)} />
      </div>

      {/* At the shell rather than in the top bar: ⌘K has to answer from every
          screen, including the ones where the bar is scrolled past. */}
      {palette.isOpen && <CommandPalette onClose={palette.close} onNavigate={goTo} />}
    </div>
  );
}
