import { Badge, Button, TableCell, TableRow } from '@routly/ui';
import { formatDistanceToNow } from 'date-fns';
import { Loader2, Undo2 } from 'lucide-react';
import type { PoolDevice } from '@/lib/types';

interface PoolDeviceRowProps {
  device: PoolDevice;
  isReleasing: boolean;
  onRelease: (device: PoolDevice) => void;
  onAllocate: (device: PoolDevice) => void;
}

/** One device in a partner's pool, and what can be done with it. */
export function PoolDeviceRow({ device, isReleasing, onRelease, onAllocate }: PoolDeviceRowProps) {
  return (
    <TableRow>
      <TableCell>
        <p className="font-medium">{device.name}</p>
        <p className="text-sm text-muted-foreground">
          {device.deviceTypeName ?? 'Unknown type'} · #{device.providerDeviceId}
        </p>
      </TableCell>
      <TableCell>
        {device.ident ? (
          <code className="text-xs">{device.ident}</code>
        ) : (
          <Badge variant="secondary">No ident</Badge>
        )}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">{device.channel?.name ?? '—'}</TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {device.lastSeenAt
          ? formatDistanceToNow(new Date(device.lastSeenAt), { addSuffix: true })
          : 'Never'}
      </TableCell>
      <TableCell>
        {device.organization ? (
          <div>
            <p className="text-sm font-medium">{device.organization.name}</p>
            <p className="text-sm text-muted-foreground">{device.vehicle?.name}</p>
          </div>
        ) : (
          <Badge variant="success">Free</Badge>
        )}
      </TableCell>
      <TableCell className="text-right">
        {device.vehicleId ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onRelease(device)}
            disabled={isReleasing}
          >
            {isReleasing ? <Loader2 className="animate-spin" /> : <Undo2 />}
            Deallocate
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onAllocate(device)}
            disabled={!device.ident}
            title={device.ident ? undefined : 'Flespi has no identifier for this device yet'}
          >
            Allocate
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}
