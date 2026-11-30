// Default geofence styling
export const GEOFENCE_FILL_COLOR = '#3B82F6';
export const GEOFENCE_FILL_OPACITY = 0.2;
export const GEOFENCE_STROKE_COLOR = '#3B82F6';
// Drawing colors
export const DRAWING_FILL_COLOR = '#3B82F6';
export const DRAWING_FILL_OPACITY = 0.15;
export const DRAWING_STROKE_COLOR = '#2563EB';
export const DRAWING_STROKE_WIDTH = 2;
// Vertex styling
export const VERTEX_COLOR = '#FFFFFF';
export const VERTEX_STROKE_COLOR = '#2563EB';
export const VERTEX_RADIUS = 6;
export const MIDPOINT_RADIUS = 4;

// Circle constraints
export const MIN_RADIUS = 10; // meters
export const MAX_RADIUS = 100000; // meters
export const DEFAULT_RADIUS = 500; // meters

// Polygon constraints
export const MIN_POLYGON_POINTS = 3;
export const MAX_POLYGON_POINTS = 100;

// Circle precision (number of points to approximate circle)
export const CIRCLE_SEGMENTS = 64;

// Map layer IDs
export const LAYER_IDS = {
  fill: 'geofence-fill',
  stroke: 'geofence-stroke',
  vertices: 'geofence-vertices',
  midpoints: 'geofence-midpoints',
  drawingLine: 'drawing-line',
} as const;

// Map source IDs
export const SOURCE_IDS = {
  geofence: 'geofence-source',
  vertices: 'vertices-source',
  midpoints: 'midpoints-source',
  drawingLine: 'drawing-line-source',
} as const;
