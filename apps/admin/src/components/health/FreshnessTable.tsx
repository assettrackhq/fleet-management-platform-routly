import {
  ago,
  Badge,
  Card,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@routly/ui';
import type { FleetHealth } from '@/lib/types';

/**
 * A tracker that died and a truck parked for the weekend look identical in the
 * fleet list. Here they do not: the first stops reporting, the second keeps
 * reporting a speed of zero.
 */
const STALE_AFTER_SECONDS = 60 * 60;
const OVERDUE_AFTER_SECONDS = 6 * 60 * 60;

export function FreshnessTable({ silent, freshness }: Pick<FleetHealth, 'silent' | 'freshness'>) {
  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Vehicle</TableHead>
            <TableHead>Device</TableHead>
            <TableHead>Last seen</TableHead>
            <TableHead>Messages</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {silent.map((vehicle) => (
            <TableRow key={vehicle.id}>
              <TableCell className="font-medium text-foreground">{vehicle.name}</TableCell>
              <TableCell>
                <code className="text-xs text-muted-foreground">{vehicle.ident ?? '—'}</code>
              </TableCell>
              <TableCell>
                <Badge variant="destructive">never</Badge>
              </TableCell>
              <TableCell className="tabular-nums text-muted-foreground">0</TableCell>
            </TableRow>
          ))}
          {freshness.map((vehicle) => (
            <TableRow key={vehicle.id}>
              <TableCell className="font-medium text-foreground">{vehicle.name}</TableCell>
              <TableCell>
                <code className="text-xs text-muted-foreground">{vehicle.ident}</code>
              </TableCell>
              <TableCell>
                <Badge variant={freshnessVariant(vehicle.secondsSince)}>
                  {ago(vehicle.lastSeen)}
                </Badge>
              </TableCell>
              <TableCell className="tabular-nums text-muted-foreground">
                {vehicle.messages.toLocaleString()}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function freshnessVariant(secondsSince: number): 'success' | 'warning' | 'destructive' {
  if (secondsSince > OVERDUE_AFTER_SECONDS) return 'destructive';
  if (secondsSince > STALE_AFTER_SECONDS) return 'warning';
  return 'success';
}
