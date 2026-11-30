import type * as maplibregl from 'maplibre-gl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Button, Card } from '@/components/ui';
import { CircleControls } from './CircleControls';
import { useCircleDrawing, useDrawingHistory, usePolygonDrawing } from './hooks';
import { MapCanvas, type MapCanvasRef } from './MapCanvas';
import { DrawingHint, MapUnavailable } from './MapOverlays';
import { PolygonControls } from './PolygonControls';
import { SearchBox } from './SearchBox';
import type { GeofenceGeometry, GeofenceType } from './types';

interface StepMapDrawingProps {
  type: GeofenceType;
  initialGeometry?: Partial<GeofenceGeometry>;
  onComplete: (geometry: GeofenceGeometry) => void;
  color?: string;
}

const arePointsEqual = (a: [number, number][], b: [number, number][]) => {
  if (a.length !== b.length) return false;
  return a.every((point, index) => point[0] === b[index][0] && point[1] === b[index][1]);
};

export function StepMapDrawing({ type, initialGeometry, onComplete, color }: StepMapDrawingProps) {
  const { t } = useTranslation();
  const mapRef = useRef<MapCanvasRef>(null);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  // Get initial values from geometry
  const initialCenter = initialGeometry?.type === 'CIRCLE' ? initialGeometry.center : null;
  const initialRadius = initialGeometry?.type === 'CIRCLE' ? initialGeometry.radius : undefined;
  const initialPoints = initialGeometry?.type === 'POLYGON' ? initialGeometry.coordinates : [];

  // Circle drawing state
  const circleDrawing = useCircleDrawing({
    map: mapInstance,
    isLoaded: isMapLoaded,
    isActive: type === 'CIRCLE',
    initialCenter,
    initialRadius,
    color,
  });

  // Polygon drawing state with history
  const polygonDrawing = usePolygonDrawing({
    map: mapInstance,
    isLoaded: isMapLoaded,
    isActive: type === 'POLYGON',
    initialPoints,
    color,
  });

  // History for polygon points
  const {
    currentState: polygonHistoryState,
    pushState,
    undo,
    redo,
    clearHistory,
    canUndo,
    canRedo,
  } = useDrawingHistory<[number, number][]>({
    initialState: initialPoints || [],
  });

  // Sync polygon points with history
  useEffect(() => {
    if (type !== 'POLYGON') return;
    if (polygonDrawing.points.length === 0) return;
    if (arePointsEqual(polygonDrawing.points, polygonHistoryState)) return;
    pushState(polygonDrawing.points);
  }, [type, polygonDrawing.points, polygonHistoryState, pushState]);

  // Handle map load
  const handleMapLoad = useCallback(() => {
    if (mapRef.current) {
      setMapInstance(mapRef.current.map);
      setIsMapLoaded(true);
    }
  }, []);

  // Handle search result
  const handleSearchSelect = useCallback(
    (lat: number, lon: number) => {
      if (mapRef.current) {
        mapRef.current.flyTo([lon, lat], 14);
        if (type === 'CIRCLE') {
          circleDrawing.setCenter([lon, lat]);
        }
      }
    },
    [type, circleDrawing]
  );

  // Handle undo/redo for polygon
  const handleUndo = useCallback(() => {
    const prevState = undo();
    if (prevState) {
      polygonDrawing.setPoints(prevState);
    }
  }, [undo, polygonDrawing]);

  const handleRedo = useCallback(() => {
    const nextState = redo();
    if (nextState) {
      polygonDrawing.setPoints(nextState);
    }
  }, [redo, polygonDrawing]);

  const handleClear = useCallback(() => {
    polygonDrawing.reset();
    clearHistory();
  }, [polygonDrawing, clearHistory]);

  // Check if drawing is complete
  const isComplete = type === 'CIRCLE' ? circleDrawing.isComplete : polygonDrawing.isComplete;

  // Handle continue
  const handleContinue = useCallback(() => {
    if (type === 'CIRCLE' && circleDrawing.center) {
      onComplete({
        type: 'CIRCLE',
        center: circleDrawing.center,
        radius: circleDrawing.radius,
      });
    } else if (type === 'POLYGON' && polygonDrawing.isComplete) {
      onComplete({
        type: 'POLYGON',
        coordinates: polygonDrawing.points,
      });
    }
  }, [type, circleDrawing, polygonDrawing, onComplete]);

  return (
    <div className="flex flex-col h-full">
      {/* Map container. A map that cannot start (no WebGL) degrades to a
        note instead of taking the whole editor — and the modal — with it.
        A circle can still be typed into the form; a polygon needs the map. */}
      <div className="flex-1 relative">
        <ErrorBoundary fallback={<MapUnavailable type={type} />}>
          <MapCanvas ref={mapRef} onLoad={handleMapLoad} />
        </ErrorBoundary>

        <div className="absolute top-4 left-4 right-4 z-10">
          <SearchBox onSelect={handleSearchSelect} className="max-w-sm" />
        </div>

        {!isComplete && <DrawingHint type={type} />}
      </div>

      {type === 'CIRCLE' ? (
        <CircleControls
          radius={circleDrawing.radius}
          onRadiusChange={circleDrawing.setRadius}
          hasCenter={circleDrawing.center !== null}
        />
      ) : (
        <PolygonControls
          points={polygonDrawing.points}
          isComplete={polygonDrawing.isComplete}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClear={handleClear}
        />
      )}

      <Card className="p-4 border-t gap-0">
        <Button className="w-full" onClick={handleContinue} disabled={!isComplete}>
          {t('geofences.continueStep')}
        </Button>
      </Card>
    </div>
  );
}
