import type { FuelOverviewRow } from '@/lib/api';
import { FuelDailyChart } from './FuelDailyChart';
import { FuelFillsChart } from './FuelFillsChart';

interface FuelVehicleChartsProps {
  rows: FuelOverviewRow[];
  title?: string;
}

/** The fleet screen's two time charts, drawn for one vehicle's series. */
export function FuelVehicleCharts({ rows, title }: FuelVehicleChartsProps) {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <FuelDailyChart rows={rows} title={title} />
      <FuelFillsChart rows={rows} />
    </div>
  );
}
