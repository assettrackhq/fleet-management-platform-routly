import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components/ui';
import type { CardConfig } from '../../types';
import { KpiCardContent } from '../KpiCard/KpiCardContent';
import { useCardData } from '../KpiCard/useCardData';

interface CardPreviewProps {
  config: CardConfig;
}

export function CardPreview({ config }: CardPreviewProps) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useCardData(config);

  return (
    <div className="bg-background border border-border rounded-md p-4 h-full flex flex-col">
      <h4 className="text-xs font-medium text-muted-foreground mb-2">{t('kpiBuilder.preview')}</h4>
      <div className="flex-1 min-h-[200px]">
        {isLoading && (
          <div className="flex items-center justify-center h-full">
            <Spinner />
          </div>
        )}
        {error && (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm text-error">{t('kpiBuilder.previewFailed')}</p>
          </div>
        )}
        {data && !isLoading && (
          <div className="h-full w-full">
            <KpiCardContent config={config} data={data} />
          </div>
        )}
      </div>
    </div>
  );
}
