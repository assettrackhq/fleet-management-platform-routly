import { ago, Badge, Card } from '@routly/ui';
import { Activity, AlertTriangle, HelpCircle } from 'lucide-react';
import type { FleetHealth } from '@/lib/types';

/**
 * A fleet that goes completely silent looks identical to one that is idle: the
 * backend stays healthy, `/health/ready` stays green, and a deleted DNS record
 * can cut every device off for a week without anything going red.
 */
export function IngestCard({ ingest, counts }: Pick<FleetHealth, 'ingest' | 'counts'>) {
  const state = ingest?.state ?? 'unknown';
  const Icon = state === 'ok' ? Activity : state === 'stale' ? AlertTriangle : HelpCircle;
  const variant = state === 'ok' ? 'success' : state === 'stale' ? 'destructive' : 'secondary';
  const label =
    state === 'ok'
      ? 'Data is arriving'
      : state === 'stale'
        ? 'Nothing is arriving'
        : 'Not known yet';

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Icon className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="font-medium text-foreground">Telemetry ingest</p>
            {ingest?.lastMessageAt ? (
              <p className="text-sm text-muted-foreground">
                Last message {ago(ingest.lastMessageAt)}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-5">
          <Badge variant={variant}>{label}</Badge>
          <Stat label="Reporting" value={counts.reporting} />
          <Stat label="Unclaimed" value={counts.unclaimed} />
          <Stat label="Silent" value={counts.silent} />
        </div>
      </div>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-right">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-semibold text-foreground tabular-nums">{value}</p>
    </div>
  );
}
