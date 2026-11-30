import type { ReportRun } from '@routly/shared';

export interface TimelineItem {
  id: string;
  kind: 'lifecycle' | 'change' | 'note' | 'moment' | 'runs';
  at: string;
  actor: { type: string; name: string | null } | null;
  /**
   * Plain English, for a consumer with no catalogue of its own. The web UI
   * builds its own text from the fields below, so a Russian timeline reads
   * Russian; anything new here has to keep both halves in step.
   */
  summary: string;
  /** Which moment this is, for a client that names it itself. */
  moment?: 'trip-start' | 'trip-end' | 'activity' | 'geofence-enter' | 'geofence-exit';
  /** The activity's own type and severity, when `moment` is `activity`. */
  activityType?: string;
  severity?: string;
  /** The geofence entered or left; absent when it has since been deleted. */
  geofenceName?: string;
  changes?: Record<string, { from: unknown; to: unknown }>;
  noteId?: string;
  runId?: string;
  requestedBy?: ReportRun['requestedBy'];
  status?: string;
  trigger?: string;
  durationMs?: number | null;
}
