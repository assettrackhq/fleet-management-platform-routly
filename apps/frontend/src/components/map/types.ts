export interface MapVehicleRow {
  id: string;
  name: string;
  plateNumber?: string;
  status: 'moving' | 'stopped' | 'idle' | 'offline';
  lat: number | null;
  lng: number | null;
  speed: number | null;
  heading?: number | null;
  lastUpdate?: string;
}
