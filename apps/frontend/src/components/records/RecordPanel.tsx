import { RecordHeader, SidePanel, Skeleton } from '@routly/ui';
import { Link } from '@tanstack/react-router';
import { type ComponentProps, useId } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { RecordFields } from './RecordFields';
import { recordHref } from './recordHref';
import type { RecordDescriptor } from './types';

/**
 * The header's expand control as a router link. The descriptor carries a
 * plain path — it describes a record, not a route the link can be typed
 * against — so the cast is the one place the two meet, as in the record
 * table's row links.
 */
function RouterAnchor({ href, ...props }: ComponentProps<'a'>) {
  return <Link to={href as never} {...props} />;
}

interface RecordPanelProps {
  descriptor: RecordDescriptor;
  /** The active tab. `home` plus whatever the descriptor plugs in. */
  tab: string;
  onTabChange: (tab: string) => void;
  onClose: () => void;
  homeLabel: string;
  expandLabel: string;
  windowLabel: string;
  closeLabel: string;
  isLoading?: boolean;
  className?: string;
}

/**
 * One record beside its table: the Home fields now, other tabs when their
 * issues land. The tab lives in the URL next to `?record=`, so a panel is a
 * link — Home, Timeline, Notes each openable directly.
 */
export function RecordPanel({
  descriptor,
  tab,
  onTabChange,
  onClose,
  homeLabel,
  expandLabel,
  windowLabel,
  closeLabel,
  isLoading,
  className,
}: RecordPanelProps) {
  const titleId = useId();
  const tabs = [{ id: 'home', label: homeLabel }, ...(descriptor.tabs ?? [])];
  const current = tabs.some((entry) => entry.id === tab) ? tab : 'home';
  // Expand and new window open the full page on the tab being read.
  const { type, id, list } = descriptor.record;
  const href = recordHref(type, id, { tab: current, list });

  return (
    <SidePanel labelledBy={titleId} onClose={onClose} className={className}>
      <RecordHeader
        titleId={titleId}
        icon={descriptor.icon}
        title={descriptor.title}
        subtitle={descriptor.subtitle}
        badge={descriptor.badge}
        expandHref={href}
        expandLabel={expandLabel}
        windowHref={href}
        windowLabel={windowLabel}
        link={RouterAnchor}
        onClose={onClose}
        closeLabel={closeLabel}
      />
      <Tabs value={current} onValueChange={onTabChange} className="flex min-h-0 flex-1 flex-col">
        <TabsList className="mx-5 mt-3 w-auto shrink-0 justify-start overflow-x-auto">
          {tabs.map((entry) => (
            <TabsTrigger key={entry.id} value={entry.id}>
              {entry.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="min-h-0 flex-1 overflow-y-auto pb-4">
          <TabsContent value="home" className="mt-0">
            {isLoading ? (
              <div className="flex flex-col gap-2 px-5 py-4" role="status">
                <Skeleton className="h-8 w-full" aria-hidden="true" />
                <Skeleton className="h-8 w-full" aria-hidden="true" />
                <Skeleton className="h-8 w-full" aria-hidden="true" />
              </div>
            ) : descriptor.home ? (
              descriptor.home()
            ) : (
              <RecordFields sections={descriptor.sections} />
            )}
          </TabsContent>
          {(descriptor.tabs ?? []).map((entry) => (
            <TabsContent key={entry.id} value={entry.id} className="mt-0">
              {entry.id === current ? entry.render() : null}
            </TabsContent>
          ))}
        </div>
      </Tabs>
    </SidePanel>
  );
}
