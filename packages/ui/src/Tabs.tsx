import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { cn } from './cn';
import { centreInStrip, useOverflowEdges } from './overflowEdges';
import { segmentedItem, segmentedTrack } from './segmented';

interface TabsContextValue {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  /** Ties each tab to its panel: `id` / `aria-controls` / `aria-labelledby`. */
  idFor: (part: 'tab' | 'panel', value: string) => string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs() {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error('Tabs components must be used within a Tabs provider');
  }
  return context;
}

/**
 * Uncontrolled with `defaultValue`, controlled with `value` + `onValueChange`.
 *
 * It was uncontrolled only, and that is not a missing convenience — it is the
 * reason a tab could not be linked to. Which ranking you were reading on
 * Eco-driving, which section of Settings you were in: all of it was reachable
 * only by arriving at the page and clicking, lost on reload, and impossible to
 * put in a URL because the component would not accept one. Making it
 * controllable is what lets a route own the choice; see `lib/urlState.ts` in
 * the app for which kinds of state belong there.
 *
 * Both modes, rather than controlled only, because most tab strips in this
 * product genuinely are local — a form's sections are not a question about a
 * fleet, and forcing every one of them through a route would put noise in the
 * address bar to no end.
 */
interface TabsProps {
  /** Uncontrolled: the tab to open with. Ignored when `value` is given. */
  defaultValue?: string;
  /** Controlled: the open tab. Pass `onValueChange` with it. */
  value?: string;
  onValueChange?: (value: string) => void;
  children: ReactNode;
  className?: string;
}

export function Tabs({ defaultValue, value, onValueChange, children, className }: TabsProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue ?? '');
  const baseId = useId();
  const idFor = (part: 'tab' | 'panel', tab: string) =>
    `${baseId}-${part}-${tab.replace(/[^\w-]/g, '_')}`;
  const isControlled = value !== undefined;
  const activeTab = isControlled ? value : uncontrolled;

  // A controlled strip still updates its own copy, so a caller may pass
  // `value` without `onValueChange` for a tab that is read-only for now
  // without the strip freezing.
  const setActiveTab = (next: string) => {
    if (!isControlled) setUncontrolled(next);
    onValueChange?.(next);
  };

  return (
    <TabsContext.Provider value={{ activeTab, setActiveTab, idFor }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  );
}

interface TabsListProps {
  children: ReactNode;
  className?: string;
}

export function TabsList({ children, className }: TabsListProps) {
  // The strip is not `bg-muted`, which is oklch(0.968) against a page at
  // 0.965 — invisible on its own, so the tabs would read as loose text scattered
  // above the content and the border would be doing all the work. The track is
  // cut into the page instead; see `segmented.ts`.
  const { activeTab } = useTabs();
  const ref = useRef<HTMLDivElement>(null);
  useOverflowEdges(ref);
  // A tab opened from a link or a figure can sit off the strip's edge on a phone.
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-centre whenever the open tab changes; the DOM says which one it is
  useEffect(() => {
    const strip = ref.current;
    const active = strip?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (strip && active) centreInStrip(strip, active);
  }, [activeTab]);
  return (
    <div ref={ref} className={segmentedTrack(className)} role="tablist">
      {children}
    </div>
  );
}

const NEXT_KEY: Record<string, (index: number, count: number) => number> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  ArrowUp: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

/**
 * Arrow keys, Home and End move between tabs and open the one they land on;
 * Tab itself goes on to the panel, because only the open tab is in the tab
 * order. The WAI-ARIA tabs pattern, with automatic activation.
 */
function moveBetweenTabs(event: KeyboardEvent<HTMLButtonElement>) {
  const next = NEXT_KEY[event.key];
  const list = event.currentTarget.closest('[role="tablist"]');
  if (!next || !list) return;
  const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])'));
  const index = tabs.indexOf(event.currentTarget);
  if (index === -1) return;
  event.preventDefault();
  const target = tabs[next(index, tabs.length)];
  target.focus();
  target.click();
}

interface TabsTriggerProps {
  value: string;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}

export function TabsTrigger({ value, children, className, icon }: TabsTriggerProps) {
  const { activeTab, setActiveTab, idFor } = useTabs();
  const isActive = activeTab === value;

  return (
    <button
      type="button"
      role="tab"
      id={idFor('tab', value)}
      aria-selected={isActive}
      // Only the open panel is rendered, so only its tab can point at it.
      aria-controls={isActive ? idFor('panel', value) : undefined}
      tabIndex={isActive ? 0 : -1}
      onClick={() => setActiveTab(value)}
      onKeyDown={moveBetweenTabs}
      // Lifted off the track rather than filled with the brand. The fill was
      // itself a fix for an earlier version where active was `bg-background` on
      // a `bg-muted` strip, 0.003 apart in lightness — it separated the states
      // by shouting instead of by moving the ground they sit on, which is what
      // `--surface-sunken` now does. It survives the slate palette for the same
      // reason the fill did, and without depending on the brand at all.
      className={segmentedItem(isActive, 'md', className)}
    >
      {icon}
      {children}
    </button>
  );
}

interface TabsContentProps {
  value: string;
  children: ReactNode;
  className?: string;
}

export function TabsContent({ value, children, className }: TabsContentProps) {
  const { activeTab, idFor } = useTabs();

  if (activeTab !== value) return null;

  return (
    <div
      role="tabpanel"
      id={idFor('panel', value)}
      aria-labelledby={idFor('tab', value)}
      className={cn('mt-4', className)}
    >
      {children}
    </div>
  );
}
