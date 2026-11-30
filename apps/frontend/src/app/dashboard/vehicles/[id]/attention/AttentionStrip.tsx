import { AlertTriangle, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { VehicleTab } from '@/components/vehicle/tabs';
import { cn } from '@/lib/utils';
import type { AttentionItem } from './buildAttention';

interface AttentionStripProps {
  items: AttentionItem[];
  onOpen: (tab: VehicleTab) => void;
}

const TONE: Record<AttentionItem['tone'], string> = {
  error: 'text-error',
  warning: 'text-warning',
};

/**
 * "Needs attention", above everything else (spec V4). Not rendered at all when
 * there is nothing to say: an empty box that reads "all clear" is one more
 * thing to look at on every vehicle that is fine.
 */
export function AttentionStrip({ items, onOpen }: AttentionStripProps) {
  const { t } = useTranslation();
  if (items.length === 0) return null;

  const worst = items.some((item) => item.tone === 'error') ? 'error' : 'warning';
  return (
    <section
      aria-label={t('vehiclePage.attention.title')}
      className={cn(
        'flex flex-wrap items-center gap-x-1 gap-y-1 rounded-lg border px-2 py-1',
        worst === 'error' ? 'border-error/30 bg-error/5' : 'border-warning/30 bg-warning/5'
      )}
    >
      <span className={cn('flex items-center gap-1.5 px-1 text-sm font-medium', TONE[worst])}>
        <AlertTriangle className="size-4 shrink-0" />
        {t('vehiclePage.attention.title')}
      </span>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onOpen(item.tab)}
          className={cn(
            'inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-sm transition-colors hover:bg-background/70',
            TONE[item.tone]
          )}
        >
          {item.text}
          <ChevronRight className="size-3.5 opacity-60" />
        </button>
      ))}
    </section>
  );
}
