import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { Fragment, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, EmptyState, Spinner } from '@/components/ui';
import { useRecordTimeline } from '@/hooks';
import type { RecordType, TimelineItem, TimelineKind } from '@/lib/api';
import { formatDateTime } from '@/lib/locale';
import { cn } from '@/lib/utils';
import { TimelineRow } from './TimelineRow';
import { useTimelineText } from './timelineText';

const KINDS = ['lifecycle', 'change', 'note', 'moment'] as const;
const KIND_LABEL_KEYS = {
  lifecycle: 'records.timelineKindLifecycle',
  change: 'records.timelineKindChange',
  note: 'records.timelineKindNote',
  moment: 'records.timelineKindMoment',
} as const;
function kindLabel(t: TFunction, kind: (typeof KINDS)[number]): string {
  return t(KIND_LABEL_KEYS[kind]);
}
const MONTH_HEADING: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' };
interface RecordTimelineProps {
  type: RecordType;
  id: string;
  extraFilters?: { kind: NonNullable<TimelineKind>; label: string }[];
  renderByKind?: Partial<Record<NonNullable<TimelineKind>, (item: TimelineItem) => ReactNode>>;
  onSelectByKind?: Partial<Record<NonNullable<TimelineKind>, (item: TimelineItem) => void>>;
}
export function RecordTimeline({
  type,
  id,
  extraFilters = [],
  renderByKind,
  onSelectByKind,
}: RecordTimelineProps) {
  const { t } = useTranslation();
  const [kind, setKind] = useState<TimelineKind | undefined>(undefined);
  const timelineText = useTimelineText(type);
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useRecordTimeline(
    type,
    id,
    kind
  );
  const items = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);
  const months = useMemo(() => {
    const groups = new Map<string, { label: string; rows: TimelineItem[] }>();
    for (const item of items) {
      const date = new Date(item.at);
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      const group = groups.get(key) ?? {
        label: formatDateTime(date, MONTH_HEADING),
        rows: [],
      };
      group.rows.push(item);
      groups.set(key, group);
    }
    return [...groups.values()];
  }, [items]);
  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-foreground">{t('records.timelineTitle')}</h3>
        <div className="flex flex-wrap gap-1">
          <FilterButton active={kind === undefined} onClick={() => setKind(undefined)}>
            {t('records.timelineFilterAll')}
          </FilterButton>
          {KINDS.map((k) => (
            <FilterButton
              key={k}
              active={kind === k}
              onClick={() => setKind(kind === k ? undefined : k)}
            >
              {kindLabel(t, k)}
            </FilterButton>
          ))}
          {extraFilters.map((filter) => (
            <FilterButton
              key={filter.kind}
              touchTarget
              active={kind === filter.kind}
              onClick={() => setKind(kind === filter.kind ? undefined : filter.kind)}
            >
              {filter.label}
            </FilterButton>
          ))}
        </div>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : items.length === 0 ? (
        <EmptyState title={t('records.timelineEmpty')} />
      ) : (
        <div className="space-y-4">
          {months.map((month) => (
            <section key={month.label} aria-label={month.label}>
              <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {month.label}
              </h4>
              <div className="space-y-3">
                {month.rows.map((item) => {
                  const render = renderByKind?.[item.kind];
                  const select = onSelectByKind?.[item.kind];
                  const content = render ? (
                    render(item)
                  ) : (
                    <TimelineRow key={item.id} item={item} text={timelineText(item)} type={type} />
                  );
                  return select ? (
                    <button
                      key={item.id}
                      type="button"
                      className="min-h-11 w-full text-left"
                      onClick={() => select(item)}
                    >
                      {content}
                    </button>
                  ) : (
                    <Fragment key={item.id}>{content}</Fragment>
                  );
                })}
              </div>
            </section>
          ))}
          {hasNextPage ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
            >
              {t('records.timelineLoadMore')}
            </Button>
          ) : null}
        </div>
      )}
    </Card>
  );
}
function FilterButton({
  active,
  onClick,
  children,
  touchTarget,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  touchTarget?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-md px-2 py-1 text-xs transition-colors',
        touchTarget && 'min-h-11 min-w-11',
        active
          ? 'bg-secondary font-medium text-foreground'
          : 'text-muted-foreground hover:text-foreground'
      )}
    >
      {children}
    </button>
  );
}
