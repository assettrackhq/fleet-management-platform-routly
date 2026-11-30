export interface DemoIdentity {
  ident: string | null;
  provider: string | null;
  providerDeviceId: string | null;
}

/** Tracker identity lives outside the mutable vehicle records. */
export const deviceIdentities = new Map<string, DemoIdentity>();

export function identityOf(vehicle: { id: string }): DemoIdentity {
  return (
    deviceIdentities.get(vehicle.id) ?? { ident: null, provider: null, providerDeviceId: null }
  );
}

export function withIdentity<T extends { id: string }>(vehicle: T): T & DemoIdentity {
  return { ...vehicle, ...identityOf(vehicle) };
}
