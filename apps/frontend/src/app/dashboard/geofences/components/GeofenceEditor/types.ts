export type GeofenceType = 'CIRCLE' | 'POLYGON';

export type EditorStep = 'type-select' | 'drawing' | 'details';

interface CircleGeometry {
  type: 'CIRCLE';
  center: [number, number]; // [lng, lat]
  radius: number; // meters
}

interface PolygonGeometry {
  type: 'POLYGON';
  coordinates: [number, number][]; // Array of [lng, lat]
}

export type GeofenceGeometry = CircleGeometry | PolygonGeometry;

export interface GeofenceEditorProps {
  isOpen: boolean;
  onClose: () => void;
  initialType?: GeofenceType;
  initialGeometry?: Partial<GeofenceGeometry>;
  onSave: (geometry: GeofenceGeometry) => void;
}
