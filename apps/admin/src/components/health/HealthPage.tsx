import {
  ago,
  Button,
  Card,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@routly/ui';
import { PlugZap, Radio } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/shared';
import { useClaimDevice, useFleetHealth } from '@/hooks/useFleetHealth';
import { FreshnessTable } from './FreshnessTable';
import { IngestCard } from './IngestCard';

const WINDOW_DAYS = 7;

/**
 * Is the data arriving?
 *
 * Without this page every fact on it has to be gathered with hand-written
 * queries: which trackers report, which have no vehicle, which vehicles have
 * gone quiet. The numbers are all present — ClickHouse holding the telemetry,
 * Postgres the fleet — and nothing else joins them, so most of a fleet's
 * telemetry can produce no trip, no event and no score while every dashboard
 * looks healthy.
 */
export function HealthPage() {
  const { data, isLoading, error } = useFleetHealth(WINDOW_DAYS);
  const claim = useClaimDevice();
  const [claiming, setClaiming] = useState<string | null>(null);

  const handleClaim = async (ident: string) => {
    setClaiming(ident);
    try {
      const vehicle = await claim.mutateAsync(ident);
      toast.success(`Registered ${vehicle.name}`);
    } catch (caught) {
      toast.error('Could not register the vehicle', {
        description: caught instanceof Error ? caught.message : undefined,
      });
    } finally {
      setClaiming(null);
    }
  };

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState title="Could not load ingest health" message={error.message} />;
  if (!data) return null;

  return (
    <>
      <PageHeader
        title="Ingest health"
        description="What is actually reporting, and what has gone quiet"
      />

      <IngestCard ingest={data.ingest} counts={data.counts} />

      <section className="space-y-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">Devices with no vehicle</h2>
          <p className="text-sm text-muted-foreground">
            Their data is stored but never processed: no trips, no events, no scores. Register a
            vehicle and it all starts working.
          </p>
        </div>

        {data.unclaimed.length === 0 ? (
          <EmptyState
            icon={PlugZap}
            title="Every device has a vehicle"
            description="Nothing is reporting into nothing."
          />
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Device</TableHead>
                  <TableHead>Messages</TableHead>
                  <TableHead>Last seen</TableHead>
                  <TableHead>Top speed</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.unclaimed.map((device) => (
                  <TableRow key={device.ident}>
                    <TableCell>
                      <code className="text-sm text-foreground">{device.ident}</code>
                    </TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {device.messages.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {ago(device.lastSeen)}
                    </TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {device.maxSpeed} km/h
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        disabled={claiming !== null}
                        onClick={() => handleClaim(device.ident)}
                      >
                        {claiming === device.ident ? 'Registering…' : 'Register'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </section>

      <section className="space-y-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">Data freshness</h2>
          <p className="text-sm text-muted-foreground">Worst first.</p>
        </div>

        {data.freshness.length === 0 && data.silent.length === 0 ? (
          <EmptyState
            icon={Radio}
            title="No vehicles to report on"
            description="Register a device and it appears here."
          />
        ) : (
          <FreshnessTable silent={data.silent} freshness={data.freshness} />
        )}
      </section>
    </>
  );
}
