import { Card } from '@routly/ui';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageBody, PageShell, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { RecordFields } from './RecordFields';
import type { RecordDescriptor } from './types';

interface RecordPageProps {
  /** The same descriptor the side panel draws: its fields go left, its tabs right. */
  descriptor: RecordDescriptor;
  /** The list this record belongs to, first in the breadcrumb. */
  parent: { label: string; to: string };
  /** What names the record in the breadcrumb, e.g. `#4f2a1c`. */
  reference: string;
  breadcrumbLabel: string;
  /** Previous/next across the list, at the end of the breadcrumb row. */
  pager?: ReactNode;
  /** The active tab; unknown or absent reads as the first. */
  tab?: string;
  onTabChange: (tab: string) => void;
  /** Under the fields: blocks that act on the record rather than describe it. */
  aside?: ReactNode;
}

/**
 * One record on a page of its own: the panel's layout with room to spare.
 * Breadcrumb and previous/next on top, the Home fields down the left, the
 * tabs on the right. Below `xl` they stack as fields, tabs, then the aside:
 * a third of a laptop's content area cuts timestamps and places off, and on
 * a phone the record's map or history should not wait below its forms.
 */
export function RecordPage({
  descriptor,
  parent,
  reference,
  breadcrumbLabel,
  pager,
  tab,
  onTabChange,
  aside,
}: RecordPageProps) {
  const tabs = descriptor.tabs ?? [];
  const current = tabs.find((entry) => entry.id === tab)?.id ?? tabs[0]?.id;

  return (
    <PageShell>
      <PageBody className="[&>*+*]:mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav aria-label={breadcrumbLabel}>
            <ol className="flex items-center gap-1 text-sm">
              <li>
                {/* The parent is caller data, not a route this shell can name. */}
                <Link
                  to={parent.to as never}
                  className="text-muted-foreground transition-colors hover:text-accent"
                >
                  {parent.label}
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="size-3.5 text-muted-foreground" />
              </li>
              <li aria-current="page" className="font-medium text-foreground tabular-nums">
                {reference}
              </li>
            </ol>
          </nav>
          {pager}
        </div>

        <header className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
            {descriptor.icon}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold text-foreground">{descriptor.title}</h1>
            {descriptor.subtitle && (
              <p className="truncate text-sm text-muted-foreground">{descriptor.subtitle}</p>
            )}
          </div>
        </header>

        {/* The tabs span both rows; the `1fr` second row takes their extra
            height, so the aside sits right under the fields, not under a gap. */}
        <div className="grid items-start gap-3 xl:grid-cols-12 xl:grid-rows-[auto_1fr]">
          <Card className="min-w-0 gap-0 py-0 xl:col-span-4">
            {descriptor.home ? descriptor.home() : <RecordFields sections={descriptor.sections} />}
          </Card>
          {current && (
            <Tabs
              value={current}
              onValueChange={onTabChange}
              className="min-w-0 xl:col-span-8 xl:row-span-2"
            >
              <TabsList className="max-w-full justify-start overflow-x-auto">
                {tabs.map((entry) => (
                  <TabsTrigger key={entry.id} value={entry.id}>
                    {entry.label}
                  </TabsTrigger>
                ))}
              </TabsList>
              {tabs.map((entry) => (
                <TabsContent key={entry.id} value={entry.id} className="mt-3">
                  {entry.id === current ? entry.render() : null}
                </TabsContent>
              ))}
            </Tabs>
          )}
          {aside && <div className="min-w-0 space-y-3 xl:col-span-4">{aside}</div>}
        </div>
      </PageBody>
    </PageShell>
  );
}
