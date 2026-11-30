import type { Prisma, TelemetryProvider } from '@prisma/client';
import type { FastifyInstance } from 'fastify';

export type VehicleWithRelations = Prisma.VehicleGetPayload<{
  include: {
    group: { select: { id: true; name: true } };
  };
}> & {
  driverId: string | null;
  driver: { id: string; name: string } | null;
  ident: string | null;
  provider: TelemetryProvider | null;
  providerDeviceId: string | null;
};

export type LatestPosition =
  Awaited<ReturnType<FastifyInstance['telemetry']['getLatestPositionsByIdentBulk']>> extends Map<
    string,
    infer V
  >
    ? V
    : never;

export type TelemetryStats =
  Awaited<ReturnType<FastifyInstance['telemetry']['getStatsByIdentBulk']>> extends Map<
    string,
    infer V
  >
    ? V
    : never;

export interface FleetPage {
  vehicles: VehicleWithRelations[];
  total: number;
  vehicleIdentMap: Map<string, string>;
  positionsByIdent: Map<string, LatestPosition>;
  statsByVehicle: Map<string, TelemetryStats>;
}
