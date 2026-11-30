import { ErrorState, LoadingState } from '@routly/ui';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { usePlayback, useVehicleTrack } from '@/hooks';
import { useIsNarrow } from '@/hooks/useMediaQuery';
import type { TrackPoint, VehicleTrack } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { MobileReplay } from './MobileReplay';
import { PlaybackControls } from './PlaybackControls';
import { PlaybackMap } from './PlaybackMap';
import { ReplayNotice } from './ReplayNotice';
import { indexAt } from './replayWindow';

export interface TrackReplayProps {
  vehicleId: string;
  /** The window to replay, ISO. Pad a point record with `replayWindow` first. */
  from: string;
  to: string;
  /** Open the replay at this moment instead of the window's start. */
  focusAt?: string | null;
  /** A track already in hand (a trip's detail carries one); skips the fetch. */
  track?: TrackPoint[];
  startAddress?: string;
  endAddress?: string;
  /** Full-height shell region, only on the trip page's mobile Map tab. */
  mobileFullscreen?: boolean;
  /** A compact, controls-free map on the phone's trip details page. */
  mobilePreview?: boolean;
}

/** The server's points carry a nullable course; playback wants every field. */
function toTrackPoints(points: VehicleTrack['points']): TrackPoint[] {
  return points.map(({ timestamp, lat, lon, speed, course }) => ({
    timestamp,
    lat,
    lon,
    speed,
    course: course ?? 0,
  }));
}

/**
 * Replay where a unit went over any window: a trip, an idle, the minutes
 * around a fuel fill. It draws the route, the events inside the window and a
 * marker that plays it back, starting at `focusAt` when a link named a moment.
 */
export function TrackReplay({
  vehicleId,
  from,
  to,
  focusAt,
  track: given,
  startAddress,
  endAddress,
  mobileFullscreen,
  mobilePreview,
}: TrackReplayProps) {
  const { t } = useTranslation();
  const mobile = useIsNarrow();
  const [isFollowing, setIsFollowing] = useState(true);
  // With a track in hand the query stays disabled: no id, no request.
  const query = useVehicleTrack(given ? undefined : vehicleId, { from, to });
  const fetched = query.data?.points;
  const track = useMemo(() => given ?? toTrackPoints(fetched ?? []), [given, fetched]);
  const startIndex = useMemo(() => indexAt(track, focusAt), [track, focusAt]);
  const playback = usePlayback(track, startIndex);

  if (!given && query.isLoading) return <LoadingState label={t('replay.loading')} />;
  if (!given && query.error) {
    return <ErrorState title={t('replay.loadFailed')} message={query.error.message} />;
  }
  // The server answers a unit with no tracker with a message and no points.
  if (!given && query.data?.message) {
    return <ReplayNotice title={t('replay.noTrackerTitle')} hint={t('replay.noTrackerHint')} />;
  }
  if (track.length < 2) {
    const window = {
      from: formatDateTime(new Date(from), DATETIME_SECONDS),
      to: formatDateTime(new Date(to), DATETIME_SECONDS),
    };
    return track.length === 0 ? (
      <ReplayNotice title={t('replay.emptyTitle')} hint={t('replay.emptyHint', window)} />
    ) : (
      <ReplayNotice title={t('replay.singleTitle')} hint={t('replay.singleHint')} />
    );
  }

  // Keep controls usable even on devices without WebGL.
  const map = (
    <ErrorBoundary
      fallback={
        <ReplayNotice
          title={t('replay.mapUnavailableTitle')}
          hint={t('replay.mapUnavailableHint')}
        />
      }
    >
      <PlaybackMap
        track={track}
        currentIndex={playback.currentIndex}
        currentPoint={playback.currentPoint}
        isPlaying={playback.isPlaying}
        isFollowing={isFollowing}
        vehicleId={vehicleId}
        startTime={from}
        endTime={to}
        startAddress={startAddress}
        endAddress={endAddress}
        className={mobile ? 'h-full touch-none' : 'h-[500px]'}
      />
    </ErrorBoundary>
  );
  const controls = (
    <PlaybackControls
      mobile={mobile}
      clockTime={playback.currentPoint?.timestamp}
      isPlaying={playback.isPlaying}
      playbackSpeed={playback.playbackSpeed}
      progress={playback.progress}
      elapsedSeconds={playback.elapsedSeconds}
      totalSeconds={playback.totalSeconds}
      currentSpeed={playback.currentPoint?.speed ?? 0}
      trackLength={track.length}
      isFollowing={isFollowing}
      onToggle={playback.toggle}
      onSeek={playback.seek}
      onSetSpeed={playback.setSpeed}
      onToggleFollow={() => setIsFollowing((following) => !following)}
    />
  );
  if (mobile && mobilePreview) return <div className="h-[45dvh] overflow-hidden">{map}</div>;
  if (mobile)
    return (
      <MobileReplay
        vehicleId={vehicleId}
        from={from}
        to={to}
        track={track}
        onSeek={playback.seek}
        controls={controls}
        fullscreen={mobileFullscreen}
      >
        {map}
      </MobileReplay>
    );
  return (
    <div className="space-y-3">
      {map}
      {controls}
    </div>
  );
}
