import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Input, Label } from '@/components/ui';
import { getVizDef } from '../../constants';
import type { CardConfig, CardWidth, GroupingType, VisualizationType } from '../../types';
import { FilterSection } from './FilterSection';
import { GroupingSelector } from './GroupingSelector';
import { MetricSelector } from './MetricSelector';
import { VizTypeSelector } from './VizTypeSelector';
import { WidthSelector } from './WidthSelector';

interface ConfigPanelProps {
  config: CardConfig;
  onChange: (config: CardConfig) => void;
}

export function ConfigPanel({ config, onChange }: ConfigPanelProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const vizDef = getVizDef(config.vizType);
  const effectiveGrouping =
    vizDef.needsGrouping && config.grouping === 'none' ? 'byVehicle' : config.grouping;

  const update = (partial: Partial<CardConfig>) => {
    onChange({ ...config, ...partial, updatedAt: new Date().toISOString() });
  };

  const handleVizChange = (vizType: VisualizationType) => {
    const newViz = getVizDef(vizType);
    update({
      vizType,
      grouping: !newViz.needsGrouping
        ? 'none'
        : config.grouping === 'none'
          ? 'byVehicle'
          : config.grouping,
      secondaryMetric: newViz.supportsSecondary ? config.secondaryMetric : undefined,
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <Label htmlFor={`${fieldId}-title`}>{t('kpiBuilder.cardTitle')}</Label>
        <Input
          id={`${fieldId}-title`}
          className="mt-1.5 w-full h-10"
          type="text"
          value={config.title}
          onChange={(e) => update({ title: e.target.value })}
          placeholder={t('kpiBuilder.cardTitlePlaceholder')}
        />
      </div>

      <VizTypeSelector value={config.vizType} onChange={handleVizChange} />

      <MetricSelector
        label={t('kpiBuilder.metric')}
        value={config.metric}
        onChange={(metric) => {
          if (metric) update({ metric });
        }}
      />

      {vizDef.supportsSecondary && (
        <MetricSelector
          label={t('kpiBuilder.secondaryMetric')}
          value={config.secondaryMetric}
          onChange={(secondaryMetric) => update({ secondaryMetric })}
          optional
        />
      )}

      {vizDef.needsGrouping && (
        <GroupingSelector
          value={effectiveGrouping}
          onChange={(grouping: GroupingType) => update({ grouping })}
          allowNone={false}
        />
      )}

      <WidthSelector
        value={config.cardWidth}
        onChange={(cardWidth: CardWidth) => update({ cardWidth })}
      />

      <FilterSection
        dateRange={config.dateRange}
        onDateRangeChange={(dateRange) => update({ dateRange, rollingDays: undefined })}
        vehicleId={config.filters.vehicleIds?.[0]}
        onVehicleChange={(id) =>
          update({ filters: { ...config.filters, vehicleIds: id ? [id] : undefined } })
        }
        groupId={config.filters.groupIds?.[0]}
        onGroupChange={(id) =>
          update({ filters: { ...config.filters, groupIds: id ? [id] : undefined } })
        }
        driverId={config.filters.driverIds?.[0]}
        onDriverChange={(id) =>
          update({ filters: { ...config.filters, driverIds: id ? [id] : undefined } })
        }
      />
    </div>
  );
}
