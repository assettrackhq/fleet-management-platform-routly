import { z } from 'zod';

/**
 * The tracker behind a vehicle, as a non-admin may see it.
 *
 * A pool device carries what its provider synced (type name, channel protocol);
 * a customer's own device falls back to its catalogue type (#109). The full
 * record is readable only through `/v1/admin/*` or the devices routes.
 */
export const vehicleDeviceSchema = z.looseObject({
  type: z.string().nullable().describe("The provider's device type, e.g. `Teltonika FMB920`."),
  protocol: z.string().nullable().describe('Channel protocol, or the tracker family.'),
  phone: z
    .string()
    .nullable()
    .describe("The tracker's SIM number. MANAGER and above only; null for other roles."),
});

interface DeviceRow {
  deviceTypeName: string | null;
  phone: string | null;
  channel: { protocolName: string | null } | null;
  deviceType: { vendor: string; model: string; protocol: string | null } | null;
}

export function vehicleDevice(
  device: DeviceRow | null,
  canSeePhone: boolean
): z.infer<typeof vehicleDeviceSchema> {
  const type = device?.deviceType;
  return {
    type: device?.deviceTypeName ?? (type ? `${type.vendor} ${type.model}` : null),
    protocol: device?.channel?.protocolName ?? type?.protocol ?? null,
    // A SIM number reaches the person who can be billed for it or text the
    // device; for everyone else it is a phone number to leak.
    phone: canSeePhone ? (device?.phone ?? null) : null,
  };
}
