import type { ReactNode } from 'react';
import type { TrackPoint } from '@/lib/api';
import { cn } from '@/lib/utils';
import { ReplayEventsSheet } from './ReplayEventsSheet';

interface MobileReplayProps {
  vehicleId: string;
  from: string;
  to: string;
  track: TrackPoint[];
  onSeek: (index: number) => void;
  children: ReactNode;
  controls: ReactNode;
  fullscreen?: boolean;
}

export function MobileReplay({ children, controls, fullscreen, ...events }: MobileReplayProps) {
  return (
    <div
      className={cn(
        'flex min-h-0 flex-col overflow-hidden overscroll-none bg-background',
        fullscreen ? 'h-full' : 'h-[calc(100dvh-10rem-var(--safe-top)-var(--safe-bottom))]'
      )}
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="absolute inset-0 touch-none">{children}</div>
        <ReplayEventsSheet {...events} lockScroll={fullscreen ?? false} />
      </div>
      {controls}
    </div>
  );
}
