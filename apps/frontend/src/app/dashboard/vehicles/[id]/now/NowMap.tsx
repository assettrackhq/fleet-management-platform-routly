import { Link } from '@tanstack/react-router';
import { Map as MapIcon, Maximize2, Minimize2 } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MapVehicleRow } from '@/components/map/types';
import { Button, Spinner } from '@/components/ui';
import { useVehicleTrack } from '@/hooks';
import type { LiveVehicle } from '@/lib/api';

const MiniMap = lazy(() => import('./MiniMap'));

/** The track endpoint answers at most 31 days; a longer custom period shows its last month. */
const TRACK_MAX_MS = 31 * 86_400_000;

interface NowMapProps {
  vehicleId: string;
  name: string;
  live?: LiveVehicle;
  range: { from: string; to: string };
}

/** The mini-map with its two ways out: full screen in place, or the fleet map. */
export function NowMap({ vehicleId, name, live, range }: NowMapProps) {
  const { t } = useTranslation();
  const frame = useRef<HTMLDivElement>(null);
  const [isFull, setIsFull] = useState(false);

  const trackRange = useMemo(() => {
    const to = Math.min(Date.parse(range.to), Date.now());
    const from = Math.max(Date.parse(range.from), to - TRACK_MAX_MS);
    return { from: new Date(from).toISOString(), to: new Date(to).toISOString() };
  }, [range.from, range.to]);
  const { data } = useVehicleTrack(vehicleId, trackRange);
  const track = useMemo(() => data?.points ?? [], [data]);

  const vehicle = useMemo<MapVehicleRow | null>(() => {
    if (!live?.position) return null;
    return {
      id: vehicleId,
      name,
      status: live.status === 'parked' ? 'stopped' : live.status,
      lat: live.position.lat,
      lng: live.position.lon,
      speed: typeof live.sensors.speed === 'number' ? live.sensors.speed : null,
      heading: live.position.course,
    };
  }, [live, name, vehicleId]);

  useEffect(() => {
    const sync = () => setIsFull(document.fullscreenElement === frame.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frame.current?.requestFullscreen?.();
  };

  const expandLabel = isFull ? t('vehiclePage.now.collapseMap') : t('vehiclePage.now.expandMap');
  return (
    <div ref={frame} className="relative h-full min-h-0 bg-muted">
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center">
            <Spinner size="sm" />
          </div>
        }
      >
        <MiniMap track={track} vehicle={vehicle} />
      </Suspense>
      <div className="absolute top-2 right-2 z-10 flex gap-1.5">
        <Button variant="outline" size="sm" asChild className="bg-card/90 backdrop-blur-sm">
          <Link to="/dashboard" search={{ view: 'map', vehicle: vehicleId }}>
            <MapIcon />
            {t('vehiclePage.now.fleetMap')}
          </Link>
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={toggleFull}
          aria-label={expandLabel}
          title={expandLabel}
          className="bg-card/90 backdrop-blur-sm"
        >
          {isFull ? <Minimize2 /> : <Maximize2 />}
        </Button>
      </div>
    </div>
  );
}
