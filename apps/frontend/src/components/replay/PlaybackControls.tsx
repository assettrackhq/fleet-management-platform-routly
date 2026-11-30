import { Locate, LocateOff, Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Card, SegmentedControl } from '@/components/ui';
import { SPEED_OPTIONS } from '@/hooks';
import { formatDuration, formatSpeed } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { MobilePlaybackControls } from './MobilePlaybackControls';

const SPEED_CHOICES = SPEED_OPTIONS.map((speed) => ({
  value: String(speed),
  label: `${speed}x`,
}));

export interface PlaybackControlsProps {
  mobile?: boolean;
  clockTime?: string;
  isPlaying: boolean;
  playbackSpeed: number;
  progress: number;
  elapsedSeconds: number;
  totalSeconds: number;
  currentSpeed: number;
  trackLength: number;
  isFollowing: boolean;
  onToggle: () => void;
  onSeek: (index: number) => void;
  onSetSpeed: (speed: number) => void;
  onToggleFollow: () => void;
}

export function PlaybackControls(props: PlaybackControlsProps) {
  const { t } = useTranslation();
  if (props.mobile) return <MobilePlaybackControls {...props} />;
  const {
    isPlaying,
    playbackSpeed,
    progress,
    elapsedSeconds,
    totalSeconds,
    currentSpeed,
    trackLength,
    isFollowing,
    onToggle,
    onSeek,
    onSetSpeed,
    onToggleFollow,
  } = props;
  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = Number(e.target.value);
    onSeek(Math.round(value * (trackLength - 1)));
  };

  return (
    <Card className="p-3 space-y-2 gap-0">
      <input
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={progress}
        onChange={handleSliderChange}
        className="w-full h-2 bg-muted rounded-md appearance-none cursor-pointer accent-accent"
      />

      <div className="flex items-center gap-3">
        {/* `size="icon"`: the default size's 16px of padding a side left a
            36px button 4px for its glyph, and the play button drew as a blank disc. */}
        <Button
          size="icon"
          className="shrink-0"
          onClick={onToggle}
          aria-label={isPlaying ? t('trips.pause') : t('trips.play')}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </Button>

        <SegmentedControl
          size="sm"
          stretch={false}
          options={SPEED_CHOICES}
          value={String(playbackSpeed)}
          onChange={(speed) => onSetSpeed(Number(speed))}
          aria-label={t('trips.playbackSpeed')}
        />

        <span className="text-sm text-muted-foreground tabular-nums ml-auto">
          {formatDuration(Math.round(elapsedSeconds))} / {formatDuration(Math.round(totalSeconds))}
        </span>

        <span className="text-sm font-medium tabular-nums min-w-[60px] text-right">
          {formatSpeed(currentSpeed)}
        </span>

        <button
          type="button"
          onClick={onToggleFollow}
          className={cn(
            'flex items-center justify-center w-9 h-9 rounded-md transition-colors',
            isFollowing
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:text-foreground'
          )}
          aria-pressed={isFollowing}
          aria-label={t('trips.followVehicle')}
        >
          {isFollowing ? <Locate className="w-4 h-4" /> : <LocateOff className="w-4 h-4" />}
        </button>
      </div>
    </Card>
  );
}
