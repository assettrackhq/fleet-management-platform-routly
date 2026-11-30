import type { TelemetryProvider } from '@prisma/client';
import type { SensorConfig } from '../../types/index.js';
import type { SensorDefinitions } from '../sensors/definitions.js';
import type { ChannelRule } from '../sensors/unit/index.js';
import type { DeviceFuel } from './deviceFuel.js';
import type { DeviceTrip } from './deviceTrip.js';

export type DeviceIndexEntry = Omit<DeviceFuel, 'fuelDefinitions'> &
  Omit<DeviceTrip, 'tripDefinitions'> & {
    deviceId: string | null;
    ident: string | null;
    vehicleId: string;
    organizationId: string;
    /** What the stages after normalisation ask of the vehicle; see `batchContext.ts`. */
    vehicle?: { name: string; plateNumber: string; groupId: string | null };
    /** The open device assignment, for the device an event is stored against. */
    installed?: { deviceId: string; since: string };
    channelConfig: SensorConfig;
    /** True when that came from sensor rows rather than the shared mapping. */
    fromSensors?: boolean;
    /** Bounds, ranges and validators of the unit's channel sensors; usually none. */
    rules?: ChannelRule[];
    /** The unit's named sensors, carried only when a rule's validator needs them. */
    definitions?: SensorDefinitions;
    fuelTankVolume?: number | null;
    initialMileage?: number | null;
    speedLimit?: number | null;
    provider?: TelemetryProvider | null;
  };
export type DeviceIndex = {
  byDeviceId: Map<string, DeviceIndexEntry>;
  byIdent: Map<string, DeviceIndexEntry>;
};
