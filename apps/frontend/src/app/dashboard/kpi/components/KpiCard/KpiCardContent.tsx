import { useTranslation } from 'react-i18next';
import type { CardConfig } from '@/app/dashboard/kpi/types';
import { formatDayTick } from '@/components/charts/chartTheme';
import type { ReportResponse } from '@/lib/api/types';
import {
  DataTableViz,
  HorizontalBarViz,
  ScatterPlotViz,
  SingleNumber,
  SparklineViz,
  StackedBarViz,
  VerticalBarViz,
} from '../Visualizations';

interface KpiCardContentProps {
  config: CardConfig;
  data: ReportResponse;
}

export function KpiCardContent({ config, data }: KpiCardContentProps) {
  const { t } = useTranslation();
  const { vizType, metric, secondaryMetric, grouping } = config;

  switch (vizType) {
    case 'singleNumber':
      return (
        <SingleNumber
          data={data}
          metric={metric}
          grouping={grouping}
          period={
            config.rollingDays
              ? t('kpiBuilder.lastDays', { count: config.rollingDays })
              : `${formatDayTick(config.dateRange.from)} – ${formatDayTick(config.dateRange.to)}`
          }
        />
      );
    case 'horizontalBar':
      return <HorizontalBarViz data={data} metric={metric} />;
    case 'verticalBar':
      return <VerticalBarViz data={data} metric={metric} />;
    case 'sparkline':
      return <SparklineViz data={data} metric={metric} />;
    case 'stackedBar':
      return <StackedBarViz data={data} metric={metric} secondaryMetric={secondaryMetric} />;
    case 'scatterPlot':
      return <ScatterPlotViz data={data} metric={metric} secondaryMetric={secondaryMetric} />;
    case 'dataTable':
      return <DataTableViz data={data} metric={metric} secondaryMetric={secondaryMetric} />;
    default:
      return <div className="text-sm text-muted-foreground">{t('kpiBuilder.unknownViz')}</div>;
  }
}
