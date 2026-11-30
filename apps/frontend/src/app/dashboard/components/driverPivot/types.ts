import type { AssetClass } from '@routly/shared';
import type { LiveState } from '@/lib/liveStates';
import type { DriverPivotRow } from './rows';

/**
 * A driver as the pivot lists them: who they are, how to reach them, the
 * vehicle they are on now and what that vehicle is doing. The vehicle comes
 * from the open assignment interval rather than `Vehicle.driverId`, which is
 * the static pairing.
 */
export interface DriverRow {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  licenseNumber?: string;
  licenseExpiry?: string;
  vehicleId?: string;
  vehicleName?: string;
  /** The unit's primary list state; the status stands in until it arrives. */
  state?: LiveState;
  status?: 'moving' | 'idle' | 'stopped' | 'offline';
  assetClass?: AssetClass;
  since?: string;
  source?: NonNullable<DriverPivotRow['source']>;
  place?: string;
}
