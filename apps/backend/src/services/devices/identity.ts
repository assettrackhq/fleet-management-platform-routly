import type { Prisma, TelemetryProvider } from '@prisma/client';

/** Identity projection used by fleet readers and vehicle API consumers. */
export const deviceIdentitySelect = {
  select: { ident: true, provider: true, providerDeviceId: true },
} as const;

/**
 * A vehicle's current tracker is its open `DeviceAssignment`. Select it with
 * this, then flatten with `withCurrentDevice` / `withDeviceIdentity`.
 */
export function currentDeviceOf<S extends Prisma.DeviceSelect>(select: S) {
  return {
    deviceAssignments: {
      where: { endedAt: null },
      take: 1,
      select: { device: { select: select } },
    },
  } as const;
}

/** Where-clause: the vehicle has no open device assignment. */
export const WITHOUT_DEVICE = { deviceAssignments: { none: { endedAt: null } } } as const;

/** Where-clause: the vehicle's current device matches. */
export function withDeviceWhere(device: Prisma.DeviceWhereInput) {
  return { deviceAssignments: { some: { endedAt: null, device } } } as const;
}

interface Identity {
  ident: string | null;
  provider: TelemetryProvider | null;
  providerDeviceId: string | null;
}

type Assigned<D = unknown> = { deviceAssignments: Array<{ device: D }> };
type DeviceOf<T extends Assigned> = T['deviceAssignments'][number]['device'];

/** Replaces the open assignment with the `device` it points at, or null. */
export function withCurrentDevice<T extends Assigned>(
  row: T
): Omit<T, 'deviceAssignments'> & { device: DeviceOf<T> | null } {
  const { deviceAssignments, ...rest } = row;
  return { ...rest, device: deviceAssignments[0]?.device ?? null };
}

/** These public fields always come from Device; a vehicle alone has none. */
export function withDeviceIdentity<T extends Assigned<Identity> & { archivedAt?: Date | null }>(
  row: T
): Omit<T, 'deviceAssignments'> & { device: DeviceOf<T> | null } & Identity & {
    isActive: boolean;
  } {
  const flat = withCurrentDevice(row);
  return {
    ...flat,
    isActive: row.archivedAt == null,
    ident: flat.device?.ident ?? null,
    provider: flat.device?.provider ?? null,
    providerDeviceId: flat.device?.providerDeviceId ?? null,
  };
}
