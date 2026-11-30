import { Locate, Maximize, Minimize, Minus, Navigation, Plus } from 'lucide-react';
import type * as maplibregl from 'maplibre-gl';
import { type MutableRefObject, type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/**
 * Map controls, styled as part of the app rather than as MapLibre's default
 * chrome — same rounded surface and border tokens as every other floating
 * panel, so the map does not look like a third-party widget dropped into the
 * page.
 *
 * The compass only appears once the map is actually rotated; an always-visible
 * reset for a state you are almost never in is just clutter.
 */

interface MapControlsProps {
  map: MutableRefObject<maplibregl.Map | null>;
  isLoaded: boolean;
  /** The element to blow up to fullscreen — the map's wrapper, not the canvas. */
  containerRef: MutableRefObject<HTMLDivElement | null>;
  className?: string;
}

function ControlGroup({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-border bg-card/90 shadow-xs backdrop-blur-sm">
      {children}
    </div>
  );
}

function ControlButton({
  onClick,
  label,
  children,
  className,
}: {
  onClick: () => void;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn(
        'flex size-control-sm items-center justify-center text-muted-foreground transition-colors',
        'hover:bg-secondary hover:text-foreground',
        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        'not-last:border-b not-last:border-border',
        className
      )}
    >
      {children}
    </button>
  );
}

export function MapControls({ map, isLoaded, containerRef, className }: MapControlsProps) {
  const { t } = useTranslation();
  const [bearing, setBearing] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !isLoaded) return;
    const handleRotate = () => setBearing(instance.getBearing());
    instance.on('rotate', handleRotate);
    return () => {
      instance.off('rotate', handleRotate);
    };
  }, [map, isLoaded]);

  // Fullscreen can also be left with Escape, which fires no click of ours.
  useEffect(() => {
    const handleChange = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, [containerRef]);

  const handleLocate = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        map.current?.flyTo({
          center: [position.coords.longitude, position.coords.latitude],
          zoom: 13,
        });
      },
      // Permission denied or no fix: the map simply stays where it is.
      () => {}
    );
  };

  const handleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void containerRef.current?.requestFullscreen();
    }
  };

  return (
    <div className={cn('flex flex-col items-end gap-1.5', className)}>
      <ControlGroup>
        <ControlButton onClick={() => map.current?.zoomIn()} label={t('map.zoomIn')}>
          <Plus className="size-3.5" />
        </ControlButton>
        <ControlButton onClick={() => map.current?.zoomOut()} label={t('map.zoomOut')}>
          <Minus className="size-3.5" />
        </ControlButton>
      </ControlGroup>

      {Math.abs(bearing) > 0.5 && (
        <ControlGroup>
          <ControlButton
            onClick={() => map.current?.easeTo({ bearing: 0, pitch: 0, duration: 400 })}
            label={t('map.resetNorth')}
          >
            <Navigation
              className="size-3.5 text-accent"
              style={{ transform: `rotate(${-bearing}deg)` }}
            />
          </ControlButton>
        </ControlGroup>
      )}

      <ControlGroup>
        <ControlButton onClick={handleLocate} label={t('map.findLocation')}>
          <Locate className="size-3.5" />
        </ControlButton>
        <ControlButton
          onClick={handleFullscreen}
          label={isFullscreen ? t('map.exitFullScreen') : t('map.fullscreen')}
        >
          {isFullscreen ? <Minimize className="size-3.5" /> : <Maximize className="size-3.5" />}
        </ControlButton>
      </ControlGroup>
    </div>
  );
}
