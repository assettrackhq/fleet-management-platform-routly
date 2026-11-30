import type { LiveVehicle, SensorChannel } from '@/lib/api';

/** What every category body is handed by the panel around it. */
export interface CategoryProps {
  vehicleId: string;
  /** The day being read, as the reader's local midnight to midnight. */
  window: { from: string; to: string };
  /** The day itself, `YYYY-MM-DD`. */
  day: string;
  /** The row picked in this category, from the URL. */
  item?: string;
  /** Picks a row, or lets it go with `undefined`. */
  onItem: (item: string | undefined) => void;
  /** The Events type filter, from the URL; absent means every type. */
  eventType?: string;
  /** Narrows the events to one type, or back to all with `undefined`. */
  onEventType: (eventType: string | undefined) => void;
  live: LiveVehicle | undefined;
  channels: SensorChannel[];
  towed: boolean;
}
