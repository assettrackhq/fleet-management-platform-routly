import * as maplibregl from 'maplibre-gl';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_CENTER, DEFAULT_ZOOM } from '@/components/map/constants';
import { fitToPoints } from '@/components/map/fitBounds';
import { useMapInstance } from '@/components/map/useMapInstance';
import { Card, Checkbox, Spinner } from '@/components/ui';
import { ThemeContext } from '@/hooks/useTheme';
import type { DrivingPin } from '@/lib/api';
import { severityPaint } from './severityTone';
import { ViolationsMapLegend } from './ViolationsMapLegend';
import { addViolationLayers, pinsGeojson, zoomClusterHandler } from './violationsMapSource';

export interface SelectedCoords {
  to: { lat: number; lon: number } | null;
  from: { lat: number; lon: number } | null;
}

export function ViolationMapCanvas({
  pins,
  selected,
}: {
  pins: DrivingPin[] | undefined;
  selected: SelectedCoords | null;
}) {
  const { t } = useTranslation();
  const [heatmap, setHeatmap] = useState(false);
  const markers = useRef<maplibregl.Marker[]>([]);

  // The tokens change with the theme, so the map's copy of them does too.
  const theme = useContext(ThemeContext)?.resolvedTheme;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the theme is the trigger
  const paint = useMemo(() => severityPaint(), [theme]);
  const geojson = useMemo(() => pinsGeojson(pins ?? [], paint), [pins, paint]);
  const { containerRef, mapRef, isLoaded } = useMapInstance({
    center: DEFAULT_CENTER,
    zoom: DEFAULT_ZOOM,
  });

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;
    addViolationLayers(map, geojson);
    const zoomIn = zoomClusterHandler(map);
    map.on('click', 'clusters', zoomIn);
    return () => {
      map.off('click', 'clusters', zoomIn);
    };
  }, [isLoaded, mapRef, geojson]);

  useEffect(() => {
    const map = mapRef.current;
    const source = map?.getSource('violations') as maplibregl.GeoJSONSource | undefined;
    if (map && source) source.setData(geojson);
  }, [geojson, mapRef]);

  useEffect(() => {
    const map = mapRef.current;
    if (isLoaded && map?.getLayer('heat')) {
      map.setLayoutProperty('heat', 'visibility', heatmap ? 'visible' : 'none');
    }
  }, [heatmap, isLoaded, mapRef]);

  // Selected violation: A → B markers with a dashed line between them when
  // both ends are known, a lone B marker when only the end is, nothing but
  // the side-list note when neither is.
  useEffect(() => {
    const map = mapRef.current;
    for (const m of markers.current) m.remove();
    markers.current = [];
    if (map?.getLayer('selected-line')) {
      map.removeLayer('selected-line');
      if (map.getSource('selected-line')) map.removeSource('selected-line');
    }
    // A theme switch builds a new instance: draw on it once it has loaded.
    if (map && isLoaded && selected?.to) {
      const b: [number, number] = [selected.to.lon, selected.to.lat];
      if (selected.from) {
        const a: [number, number] = [selected.from.lon, selected.from.lat];
        map.addSource('selected-line', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: [a, b] },
          },
        });
        map.addLayer({
          id: 'selected-line',
          type: 'line',
          source: 'selected-line',
          paint: { 'line-color': paint('CRITICAL'), 'line-width': 3, 'line-dasharray': [2, 2] },
        });
        markers.current.push(
          new maplibregl.Marker({ color: paint('LOW') }).setLngLat(a).addTo(map)
        );
      }
      markers.current.push(
        new maplibregl.Marker({ color: paint('CRITICAL') }).setLngLat(b).addTo(map)
      );
      map.easeTo({ center: b, zoom: Math.max(map.getZoom(), 13) });
    }
    return () => {
      for (const m of markers.current) m.remove();
      markers.current = [];
    };
  }, [selected, isLoaded, mapRef, paint]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && isLoaded && (pins?.length ?? 0) > 0) {
      fitToPoints(
        map,
        pins!.slice(0, 500).map((p) => ({ lat: p.lat, lng: p.lon })),
        { maxZoom: 11 }
      );
    }
  }, [isLoaded, pins, mapRef]);

  return (
    <Card className="relative min-h-0 min-w-0 flex-1 gap-0 overflow-hidden p-0">
      <div ref={containerRef} className="h-full w-full" />
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/50">
          <Spinner label={t('common.loadingMap')} />
        </div>
      )}
      <label className="absolute top-3 left-3 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-3 text-sm text-foreground shadow-xs">
        <Checkbox checked={heatmap} onChange={(e) => setHeatmap(e.target.checked)} />
        {t('driving.showHeatmap')}
      </label>
      <ViolationsMapLegend />
    </Card>
  );
}
