import type { MaintenanceRecord, MaintenanceStatus } from '@prisma/client';
import type { DueLeg, PlanWithStanding } from '../../services/maintenance/index.js';

/**
 * The units change here and nowhere else.
 *
 * Inside, everything is metres and seconds, because that is what the telemetry
 * carries. A garage talks in kilometres, engine hours and days, so this is the
 * one place that divides — the same boundary the accumulator route draws.
 */

const KM = 1000;
const HOUR = 3600;
const DAY_MS = 86_400_000;

export interface LegView {
  basis: DueLeg['basis'];
  status: MaintenanceStatus;
  /** Kilometres, engine hours, or days — whichever this leg measures. */
  remaining: number;
  /** A reading for the two counters; an ISO timestamp for the calendar. */
  dueAt: number | string;
  /** Elapsed share of the interval, 0 at origin, past 1 when overdue. */
  progress: number;
  hasReading: boolean;
  readingBehindOrigin: boolean;
}

function presentLeg(leg: DueLeg): LegView {
  const shared = {
    progress: leg.progress,
    hasReading: leg.hasReading,
    readingBehindOrigin: leg.readingBehindOrigin,
  };
  if (leg.basis === 'DISTANCE') {
    return {
      basis: leg.basis,
      status: leg.status,
      remaining: leg.remaining / KM,
      dueAt: leg.dueAt / KM,
      ...shared,
    };
  }
  if (leg.basis === 'ENGINE_HOURS') {
    return {
      basis: leg.basis,
      status: leg.status,
      remaining: leg.remaining / HOUR,
      dueAt: leg.dueAt / HOUR,
      ...shared,
    };
  }
  return {
    basis: leg.basis,
    status: leg.status,
    remaining: leg.remaining / DAY_MS,
    dueAt: new Date(leg.dueAt).toISOString(),
    ...shared,
  };
}

export function presentPlan(row: PlanWithStanding) {
  const { plan, standing } = row;
  return {
    id: plan.id,
    vehicleId: plan.vehicleId,
    vehicle: row.plan.Vehicle,
    name: plan.name,
    notes: plan.notes,
    intervalKm: plan.intervalMeters === null ? null : plan.intervalMeters / KM,
    intervalHours: plan.intervalSeconds === null ? null : plan.intervalSeconds / HOUR,
    intervalDays: plan.intervalDays,
    leadKm: plan.leadMeters === null ? null : plan.leadMeters / KM,
    leadHours: plan.leadSeconds === null ? null : plan.leadSeconds / HOUR,
    leadDays: plan.leadDays,
    lastServiceAt: plan.lastServiceAt,
    lastServiceKm: plan.lastServiceMeters === null ? null : plan.lastServiceMeters / KM,
    lastServiceHours: plan.lastServiceSeconds === null ? null : plan.lastServiceSeconds / HOUR,
    isEnabled: plan.isEnabled,
    sourceTemplateId: plan.sourceTemplateId,
    status: standing.status,
    legs: standing.legs.map(presentLeg),
    leading: standing.leading ? presentLeg(standing.leading) : null,
    odometerKm: row.odometerMeters / KM,
    engineHours: row.engineSeconds / HOUR,
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
  };
}

export function presentRecord(
  record: MaintenanceRecord & {
    Vehicle?: { id: string; name: string; plateNumber: string };
    items?: Array<{
      id: string;
      kind: string;
      description: string;
      partNumber: string | null;
      quantity: { toString(): string };
      unitPrice: { toString(): string };
    }>;
    attachments?: Array<{
      id: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      createdAt: Date;
    }>;
  }
) {
  return {
    id: record.id,
    vehicleId: record.vehicleId,
    vehicle: record.Vehicle ?? null,
    planId: record.planId,
    name: record.name,
    status: record.status,
    performedAt: record.performedAt,
    odometerKm: record.odometerMeters === null ? null : record.odometerMeters / KM,
    engineHours: record.engineSeconds === null ? null : record.engineSeconds / HOUR,
    // Decimal, so a string: JSON has one number type and it is a float.
    // Two places always: money reads "12.50", never "12.5".
    cost: record.cost === null ? null : Number(record.cost.toString()).toFixed(2),
    currency: record.currency,
    vendor: record.vendor,
    notes: record.notes,
    location: record.location,
    items: (record.items ?? []).map((item) => presentItem(item)),
    attachments: (record.attachments ?? []).map(presentAttachment),
    // The author, so a USER's phone can show Edit/Delete on their own rows
    // only — and so the journal can name who did the work.
    createdById: record.createdById,
    createdAt: record.createdAt,
  };
}

function presentItem(item: {
  id: string;
  kind: string;
  description: string;
  partNumber: string | null;
  quantity: { toString(): string };
  unitPrice: { toString(): string };
}) {
  return {
    id: item.id,
    kind: item.kind,
    description: item.description,
    partNumber: item.partNumber,
    quantity: item.quantity.toString(),
    unitPrice: item.unitPrice.toString(),
    lineTotal: (Number(item.quantity.toString()) * Number(item.unitPrice.toString())).toFixed(2),
  };
}

export function presentAttachment(attachment: {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
}) {
  return {
    id: attachment.id,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
    createdAt: attachment.createdAt,
  };
}
