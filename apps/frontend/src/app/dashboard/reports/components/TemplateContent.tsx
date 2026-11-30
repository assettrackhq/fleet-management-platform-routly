import { type BuilderState, ROW_GROUP_BY_FOR } from '../catalog';
import { offersSensorStats } from '../sensorStatColumns';
import { EventTypeSelector } from './EventTypeSelector';
import { GeofenceFilter } from './GeofenceFilter';
import { MetricSelector } from './MetricSelector';
import { RowGroupBySelector } from './RowGroupBySelector';
import { SensorStatSelector } from './SensorStatSelector';
import { ViolationsFilter } from './ViolationsFilter';

interface TemplateContentProps {
  value: BuilderState;
  onChange: (value: BuilderState) => void;
}
export function TemplateContent({ value, onChange }: TemplateContentProps) {
  const set = (patch: Partial<BuilderState>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-4">
      {value.reportType !== 'EVENTS' && (
        <RowGroupBySelector
          value={value.rowGroupBy}
          onChange={(rowGroupBy) => set({ rowGroupBy })}
          options={ROW_GROUP_BY_FOR[value.reportType]}
        />
      )}
      {value.reportType === 'OBJECTS' && (
        <MetricSelector
          value={value.selectedMetrics}
          onChange={(selectedMetrics) => set({ selectedMetrics })}
          optional={
            offersSensorStats(value.reportType, value.rowGroupBy) &&
            value.selectedSensorStats.length > 0
          }
        />
      )}
      {offersSensorStats(value.reportType, value.rowGroupBy) && (
        <SensorStatSelector
          value={value.selectedSensorStats}
          onChange={(selectedSensorStats) => set({ selectedSensorStats })}
        />
      )}
      {value.reportType === 'VIOLATIONS' && (
        <ViolationsFilter
          severities={value.severities}
          onSeverities={(severities) => set({ severities })}
          minValue={value.minValue}
          onMinValue={(minValue) => set({ minValue })}
        />
      )}
      {value.reportType === 'EVENTS' && (
        <>
          <EventTypeSelector
            value={value.selectedEventTypes}
            onChange={(selectedEventTypes) => set({ selectedEventTypes })}
          />
          <GeofenceFilter
            value={value.geofenceIds}
            onChange={(geofenceIds) => set({ geofenceIds })}
            mode={value.geofenceMode}
            onModeChange={(geofenceMode) => set({ geofenceMode })}
          />
        </>
      )}
    </div>
  );
}
