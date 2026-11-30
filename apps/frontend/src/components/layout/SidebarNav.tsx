import { useOverflowEdges } from '@routly/ui';
import { ChevronRight, Pencil } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { NavEntry } from '@/components/layout/navItems';
import { visibleNav } from '@/components/layout/navItems';
import { useModules } from '@/hooks';
import { useRole } from '@/hooks/useRole';
import { cn } from '@/lib/utils';
import { useIsActive } from './navActive';
import { SidebarLink } from './SidebarLink';
import { SidebarSetupFlyout } from './SidebarSetupFlyout';
import { WorkspaceEditor } from './WorkspaceEditor';
import { useWorkspaceLayout } from './workspaceLayout';

/**
 * The destinations in two sections. The workspace is everything a person
 * works in — the map and the trips, the numbers they add up to — and each
 * person arranges it for themselves. Setup is what an admin configures once,
 * folded away until it is wanted.
 *
 * Collapsed to the icon rail, a hairline stands in for each label and setup
 * becomes one glyph that opens its rows to the side: a fold with no label to
 * click would hide them for good, and listing them all doubled the rail.
 */

interface SidebarNavProps {
  /** Icons only, labels hidden — the rail is collapsed. */
  isCollapsed: boolean;
  /** Closes the mobile drawer once a destination is chosen. */
  onNavigate?: () => void;
}

const SETUP_OPEN_KEY = 'routly:sidebar-setup-open';

// On a touch screen base.css grows every button to 44px; the negative margin
// keeps that target without letting it push the section label away from its rows.
const HEADER_ACTION =
  'rounded-md px-1.5 py-0.5 text-2xs font-medium text-muted-foreground transition-colors pointer-coarse:-my-2.5 ' +
  'hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-2 focus-visible:outline-ring';

function readSetupOpen() {
  try {
    return globalThis.localStorage?.getItem(SETUP_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function SidebarNav({ isCollapsed, onNavigate }: SidebarNavProps) {
  const { t } = useTranslation();
  const isActive = useIsActive();
  const { role } = useRole();
  const { modules } = useModules();
  const [isEditing, setIsEditing] = useState(false);
  const [isSetupOpen, setIsSetupOpen] = useState(readSetupOpen);
  // The list scrolls above the demo card and the footer; on a phone nothing
  // else says there is more below the seventh row.
  const navRef = useRef<HTMLElement>(null);
  useOverflowEdges(navRef, 'y');

  const { workspace, setup, setupIcon } = useMemo(() => {
    const nav = visibleNav(role, modules);
    const setupNode = nav.find((node) => node.labelKey === 'setup');
    return {
      workspace: nav.filter((node): node is NavEntry => !!node.to && !node.items),
      setup: setupNode?.items ?? [],
      setupIcon: setupNode?.icon,
    };
  }, [role, modules]);
  const layout = useWorkspaceLayout(workspace);

  const isEditMode = isEditing && !isCollapsed;
  // The fold never hides the screen you are on.
  const isSetupShown = isSetupOpen || setup.some(isActive);

  const toggleSetup = () => {
    const next = !isSetupOpen;
    setIsSetupOpen(next);
    try {
      globalThis.localStorage?.setItem(SETUP_OPEN_KEY, next ? '1' : '0');
    } catch {
      // Blocked storage only costs the fold its memory.
    }
  };

  const divider = <div className="mx-2 mb-2 h-px bg-sidebar-border" />;

  return (
    <nav
      ref={navRef}
      className="edge-fade-y min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-2 scrollbar-thin"
      aria-label={t('common.mainSection')}
    >
      <div className="mb-3">
        {isCollapsed ? (
          divider
        ) : (
          <div className="flex min-h-6 items-center gap-1 px-2 py-1">
            <p className="flex-1 text-2xs font-medium text-muted-foreground">{t('nav.everyday')}</p>
            {isEditMode ? (
              <>
                {layout.isArranged ? (
                  <button type="button" className={HEADER_ACTION} onClick={layout.reset}>
                    {t('nav.editReset')}
                  </button>
                ) : null}
                <button
                  type="button"
                  className={cn(HEADER_ACTION, 'text-sidebar-primary')}
                  onClick={() => setIsEditing(false)}
                >
                  {t('nav.editDone')}
                </button>
              </>
            ) : (
              <button
                type="button"
                className={cn(HEADER_ACTION, 'flex size-6 items-center justify-center px-0')}
                onClick={() => setIsEditing(true)}
                aria-label={t('nav.editWorkspace')}
                title={t('nav.editWorkspace')}
              >
                <Pencil className="size-3" />
              </button>
            )}
          </div>
        )}
        {isEditMode ? (
          <WorkspaceEditor
            shown={layout.shown}
            hidden={layout.hidden}
            onPlace={layout.place}
            onMove={layout.move}
            onHide={layout.hide}
            onShow={layout.show}
          />
        ) : (
          <ul>
            {layout.shown.map((entry) => (
              <SidebarLink
                key={entry.to}
                entry={entry}
                isActive={isActive(entry)}
                isCollapsed={isCollapsed}
                onNavigate={onNavigate}
              />
            ))}
          </ul>
        )}
      </div>

      {setup.length > 0 && setupIcon && isCollapsed ? (
        <div className="mb-3">
          {divider}
          <SidebarSetupFlyout
            icon={setupIcon}
            entries={setup}
            isActive={isActive}
            onNavigate={onNavigate}
          />
        </div>
      ) : null}

      {setup.length > 0 && !isCollapsed ? (
        <div className="mb-3">
          <button
            type="button"
            onClick={toggleSetup}
            aria-expanded={isSetupShown}
            className={cn(
              'flex w-full items-center gap-1 rounded-md px-2 py-1 text-2xs font-medium',
              'text-muted-foreground transition-colors hover:text-sidebar-foreground',
              'focus-visible:outline-2 focus-visible:outline-ring'
            )}
          >
            <span className="flex-1 text-left">{t('nav.setup')}</span>
            <ChevronRight
              className={cn('size-3 transition-transform', isSetupShown && 'rotate-90')}
            />
          </button>
          {isSetupShown ? (
            <ul>
              {setup.map((entry) => (
                <SidebarLink
                  key={entry.to}
                  entry={entry}
                  isActive={isActive(entry)}
                  isCollapsed={false}
                  onNavigate={onNavigate}
                />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </nav>
  );
}
