import type { ReactNode } from 'react';
import { Card } from '@/components/ui';
import { cn } from '@/lib/utils';

interface SectionCardProps {
  title: string;
  /** Controls on the title row: search, pickers, buttons. */
  actions?: ReactNode;
  /** A line under the title, for a clamp notice. */
  notice?: ReactNode;
  /** Between the title and the body, outside the scroll: filters. */
  toolbar?: ReactNode;
  /** Under the body, outside the scroll: "Show more". */
  footer?: ReactNode;
  children: ReactNode;
  /** Caps the body and scrolls inside it, for a table that can run long. */
  scroll?: boolean;
}

/** One section of the Data tab: a titled card whose table runs edge to edge. */
export function SectionCard({
  title,
  actions,
  notice,
  toolbar,
  footer,
  children,
  scroll,
}: SectionCardProps) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        {notice ? <p className="basis-full text-xs text-warning">{notice}</p> : null}
      </div>
      {toolbar ? <div className="border-b border-border p-3">{toolbar}</div> : null}
      <div className={cn(scroll && 'max-h-[60vh] overflow-auto scrollbar-thin')}>{children}</div>
      {footer ? (
        <div className="flex justify-center border-t border-border p-2">{footer}</div>
      ) : null}
    </Card>
  );
}
