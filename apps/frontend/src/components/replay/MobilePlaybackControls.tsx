import { Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SPEED_OPTIONS } from '@/hooks';
import { formatDuration } from '@/lib/formatters';
import { formatDateTime, TIME_SECONDS } from '@/lib/locale';
import type { PlaybackControlsProps } from './PlaybackControls';

export function MobilePlaybackControls(props: PlaybackControlsProps) {
  const { t } = useTranslation();
  const speedIndex = SPEED_OPTIONS.indexOf(props.playbackSpeed as (typeof SPEED_OPTIONS)[number]);
  return (
    <fieldset
      className="m-0 min-w-0 shrink-0 border-t border-border bg-card px-3 pt-1 pb-[max(0.5rem,var(--safe-bottom))] pl-[max(0.75rem,var(--safe-left))] pr-[max(0.75rem,var(--safe-right))]"
      aria-label={t('replay.timeline')}
    >
      <input
        aria-label={t('replay.timeline')}
        type="range"
        min={0}
        max={Math.max(0, props.trackLength - 1)}
        step={1}
        value={Math.round(props.progress * (props.trackLength - 1))}
        onChange={(event) => props.onSeek(Number(event.target.value))}
        className="block h-11 w-full touch-pan-x cursor-pointer appearance-none bg-transparent [&::-webkit-slider-runnable-track]:h-2 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-muted [&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent [&::-moz-range-track]:h-2 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-muted [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-accent"
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={props.onToggle}
          aria-label={props.isPlaying ? t('trips.pause') : t('trips.play')}
          className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"
        >
          {props.isPlaying ? <Pause className="size-5" /> : <Play className="size-5" />}
        </button>
        <button
          type="button"
          onClick={() => props.onSetSpeed(SPEED_OPTIONS[(speedIndex + 1) % SPEED_OPTIONS.length])}
          aria-label={t('trips.playbackSpeed')}
          className="min-h-11 min-w-11 rounded-md bg-muted px-3 text-sm font-medium"
        >
          {props.playbackSpeed}x
        </button>
        <div
          className="ml-auto text-right text-xs tabular-nums text-muted-foreground"
          aria-live="off"
        >
          <p>
            {formatDuration(Math.round(props.elapsedSeconds))} /{' '}
            {formatDuration(Math.round(props.totalSeconds))}
          </p>
          {props.clockTime && (
            <time dateTime={props.clockTime}>
              {formatDateTime(new Date(props.clockTime), TIME_SECONDS)}
            </time>
          )}
        </div>
      </div>
    </fieldset>
  );
}
