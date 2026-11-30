import type * as maplibregl from 'maplibre-gl';
import { forwardRef, useCallback, useEffect, useImperativeHandle } from 'react';
import { useTranslation } from 'react-i18next';
import 'maplibre-gl/dist/maplibre-gl.css';
import { DEFAULT_CENTER, DEFAULT_ZOOM } from '@/components/map/constants';
import { useMapInstance } from '@/components/map/useMapInstance';
import { Spinner } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface MapCanvasRef {
  map: maplibregl.Map | null;
  isLoaded: boolean;
  flyTo: (center: [number, number], zoom?: number) => void;
  fitBounds: (bounds: [[number, number], [number, number]], padding?: number) => void;
}

interface MapCanvasProps {
  className?: string;
  initialCenter?: [number, number];
  initialZoom?: number;
  onLoad?: () => void;
}

export const MapCanvas = forwardRef<MapCanvasRef, MapCanvasProps>(
  ({ className, initialCenter, initialZoom, onLoad }, ref) => {
    const { t } = useTranslation();
    const { containerRef, mapRef, isLoaded } = useMapInstance({
      center: initialCenter || DEFAULT_CENTER,
      zoom: initialZoom || DEFAULT_ZOOM,
    });

    // Call onLoad after map is loaded and ref is updated
    useEffect(() => {
      if (isLoaded && mapRef.current) {
        onLoad?.();
      }
    }, [isLoaded, onLoad, mapRef]);

    // Fly to location
    const flyTo = useCallback(
      (center: [number, number], zoom?: number) => {
        mapRef.current?.flyTo({
          center,
          zoom: zoom ?? mapRef.current.getZoom(),
          duration: 1000,
        });
      },
      [mapRef]
    );

    // Fit bounds
    const fitBounds = useCallback(
      (bounds: [[number, number], [number, number]], padding: number = 50) => {
        mapRef.current?.fitBounds(bounds, { padding, maxZoom: 16 });
      },
      [mapRef]
    );

    // Expose map instance via ref
    useImperativeHandle(
      ref,
      () => ({
        map: mapRef.current,
        isLoaded,
        flyTo,
        fitBounds,
      }),
      [isLoaded, flyTo, fitBounds, mapRef]
    );

    return (
      <div className={cn('relative h-full w-full', className)}>
        <div ref={containerRef} className="h-full w-full" />
        {!isLoaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50">
            <Spinner label={t('common.loadingMap')} />
          </div>
        )}
      </div>
    );
  }
);

MapCanvas.displayName = 'MapCanvas';
