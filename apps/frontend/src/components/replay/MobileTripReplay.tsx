import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TrackReplay, type TrackReplayProps } from './TrackReplay';

interface MobileTripReplayProps extends TrackReplayProps {
  onExit: () => void;
}

/** Keep the exit available even while the track loads or has no positions. */
export function MobileTripReplay({ onExit, ...props }: MobileTripReplayProps) {
  const { t } = useTranslation();
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background">
      <button
        type="button"
        onClick={onExit}
        className="flex min-h-11 shrink-0 items-center gap-2 border-b border-border px-3 text-sm text-accent"
      >
        <ArrowLeft className="size-4" />
        {t('replay.tripDetails')}
      </button>
      <div className="min-h-0 flex-1">
        <TrackReplay {...props} mobileFullscreen />
      </div>
    </div>
  );
}
