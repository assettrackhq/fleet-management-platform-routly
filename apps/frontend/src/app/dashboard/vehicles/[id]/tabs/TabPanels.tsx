import { useState } from 'react';
import { type FuelBucket, FuelVehicleView } from '@/app/dashboard/fuel/components/FuelVehicleView';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import { TabsContent } from '@/components/ui';
import type { DayRange } from '@/components/vehicle/period';
import type { LiveVehicle, SensorChannel, VehicleDetailSdkResponse } from '@/lib/api';
import { DeviceTab } from './DeviceTab';
import { DrivingTab } from './DrivingTab';
import { DataTab } from './data/DataTab';
import { EventsTab } from './events/EventsTab';
import { MaintenanceTab } from './MaintenanceTab';
import { TripsTab } from './TripsTab';

interface TabPanelsProps {
  vehicle: VehicleDetailSdkResponse;
  towed: boolean;
  live?: LiveVehicle;
  channels: SensorChannel[];
  range: DayRange;
  isoRange: { from: string; to: string };
}

/**
 * Every tab but the overview, each on the page's period. Only the active one
 * mounts (`TabsContent` renders nothing otherwise), so a tab's queries run
 * when it is opened, not with the page.
 */
export function TabPanels({ vehicle, towed, live, channels, range, isoRange }: TabPanelsProps) {
  const [bucket, setBucket] = useState<FuelBucket>('day');
  return (
    <>
      <TabsContent value="trips" className="mt-0">
        <TripsTab vehicleId={vehicle.id} range={isoRange} />
      </TabsContent>
      <TabsContent value="events" className="mt-0">
        <EventsTab vehicleId={vehicle.id} range={isoRange} />
      </TabsContent>
      <TabsContent value="fuel" className="mt-0">
        <FuelVehicleView
          vehicleId={vehicle.id}
          range={range}
          bucket={bucket}
          onBucketChange={setBucket}
        />
      </TabsContent>
      <TabsContent value="driving" className="mt-0">
        <DrivingTab vehicleId={vehicle.id} range={range} />
      </TabsContent>
      <TabsContent value="data" className="mt-0">
        <DataTab vehicleId={vehicle.id} range={isoRange} towed={towed} />
      </TabsContent>
      <TabsContent value="maintenance" className="mt-0">
        <MaintenanceTab vehicleId={vehicle.id} />
      </TabsContent>
      <TabsContent value="device" className="mt-0">
        <DeviceTab vehicle={vehicle} live={live} channels={channels} />
      </TabsContent>
      <TabsContent value="timeline" className="mt-0">
        <RecordTimeline type="vehicle" id={vehicle.id} />
      </TabsContent>
      <TabsContent value="notes" className="mt-0">
        <RecordNotes type="vehicle" id={vehicle.id} />
      </TabsContent>
    </>
  );
}
