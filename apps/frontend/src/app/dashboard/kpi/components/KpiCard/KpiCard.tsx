import { GripVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, Spinner } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { CardConfig } from '../../types';
import { CardMenu } from './CardMenu';
import { KpiCardContent } from './KpiCardContent';
import { useCardData } from './useCardData';

interface KpiCardProps {
  config: CardConfig;
  isEditMode?: boolean;
  onEdit: (config: CardConfig) => void;
  onDuplicate: (config: CardConfig) => void;
  onDelete: (id: string) => void;
  /** Only a manager gets the fleet-wide switch; for everyone else it is absent. */
  onToggleActive?: (config: CardConfig) => void;
}

export function KpiCard({
  config,
  isEditMode,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleActive,
}: KpiCardProps) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useCardData(config);

  return (
    <Card
      className={cn(
        'flex h-full flex-col gap-0 overflow-hidden p-4',
        // Dimmed rather than hidden: the manager who switched it off is the only
        // one who still sees it, and needs to be able to switch it back.
        config.isActive === false && 'opacity-50'
      )}
    >
      <div className="flex items-center gap-2 mb-2">
        {isEditMode && (
          <div className="drag-handle cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground">
            <GripVertical className="w-4 h-4" />
          </div>
        )}
        <h3 className="min-w-0 flex-1 text-sm font-semibold text-foreground max-sm:line-clamp-2 sm:truncate">
          {config.title}
        </h3>
        {!isEditMode && (
          <CardMenu
            isActive={config.isActive !== false}
            onEdit={() => onEdit(config)}
            onDuplicate={() => onDuplicate(config)}
            onDelete={() => onDelete(config.id)}
            onToggleActive={onToggleActive ? () => onToggleActive(config) : undefined}
          />
        )}
      </div>

      <div className="flex-1 min-h-0">
        {isLoading && (
          <div className="flex items-center justify-center h-full min-h-[80px]">
            <Spinner />
          </div>
        )}
        {error && (
          <div className="flex items-center justify-center h-full min-h-[80px] text-sm text-error">
            {t('kpiBuilder.loadFailed')}
          </div>
        )}
        {data && !isLoading && <KpiCardContent config={config} data={data} />}
      </div>
    </Card>
  );
}
