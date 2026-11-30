import { useVehicleState } from '@/hooks';
import { useRole } from '@/hooks/useRole';
import { MessageLog } from './log/MessageLog';
import { RawParams } from './RawParams';
import { SensorCharts } from './SensorCharts';
import { SensorsNow } from './SensorsNow';

interface DataTabProps {
  vehicleId: string;
  /** The page's period, as the API takes it. */
  range: { from: string; to: string };
  towed: boolean;
}

/**
 * "Data": what the tracker sends, for someone checking that it sends it.
 * Everyone sees the sensors and charts the channels among them; the raw last
 * message, the message log and a chart of a raw parameter are a technician's
 * view, MANAGER and up — the API refuses the log and the parameter series and
 * leaves `raw` out below that, and the screen says nothing it can't show.
 */
export function DataTab({ vehicleId, range, towed }: DataTabProps) {
  const state = useVehicleState(vehicleId);
  const canSeeRaw = useRole().isAtLeast('MANAGER');
  const raw = state.data?.raw;

  return (
    <div className="space-y-3">
      <SensorsNow state={state.data} isLoading={state.isLoading} />
      {canSeeRaw ? <RawParams raw={raw} /> : null}
      <SensorCharts vehicleId={vehicleId} state={state.data} range={range} canSeeRaw={canSeeRaw} />
      {canSeeRaw ? (
        <MessageLog
          vehicleId={vehicleId}
          range={range}
          paramKeys={Object.keys(raw?.params ?? {}).sort()}
          towed={towed}
        />
      ) : null}
    </div>
  );
}
