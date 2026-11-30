import { MapPinOff } from 'lucide-react';

interface ReplayNoticeProps {
  title: string;
  hint: string;
  className?: string;
}

/**
 * What stands where the map would: an empty window, a single point, a unit
 * with no tracker, a browser with no WebGL. Each says why, never a blank map.
 */
export function ReplayNotice({ title, hint, className = 'h-[500px]' }: ReplayNoticeProps) {
  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center gap-1 rounded-md border border-border bg-card p-6 text-center ${className}`}
    >
      <MapPinOff className="mb-2 size-6 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="max-w-md text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}
