const ASSET_CLASSES = ['POWERED', 'UNPOWERED'] as const;
export type AssetClass = (typeof ASSET_CLASSES)[number];

// NOTE: kept hand-written — the SDK vehicle items have no `PartnerDevice`,
// `allocatedAt` or `organizationId`, while UnitsTable/UnitDialog read them.
export interface AdminVehicle {
  id: string;
  name: string;
  plateNumber: string;
  ident: string | null;
  providerDeviceId: string | null;
  provider: string | null;
  brand: string | null;
  model: string | null;
  year: number | null;
  color: string | null;
  vin: string | null;
  assetClass: AssetClass;
  fuelTankVolume: number | null;
  initialMileage: number | null;
  speedLimit: number;
  isActive: boolean;
  /** Set by an allocation; the floor for reads of raw history. */
  allocatedAt: string | null;
  organizationId: string;
  groupId: string | null;
  driverId: string | null;
  createdAt: string;
  updatedAt: string;
  PartnerDevice: { id: string; partnerId: string; providerDeviceId: string } | null;
}

// NOTE: kept hand-written — tied to the hand-written `AdminVehicle` above.
export interface OrganizationFleet {
  organization: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
    partnerId: string | null;
  };
  data: AdminVehicle[];
  groups: { id: string; name: string }[];
  drivers: { id: string; name: string }[];
}
