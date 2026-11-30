import type { RecordTargetType } from '@prisma/client';

export const RECORD_TYPES = [
  'trip',
  'activity',
  'event',
  'fuel-event',
  'maintenance-record',
  'vehicle',
  'driver',
  'report-template',
  'event-type',
] as const;

export type RecordType = (typeof RECORD_TYPES)[number];

export interface ResolvedRecordTarget {
  /** The organisation the target belongs to — always the caller's. */
  organizationId: string;
  /** Human name for audit rows and timeline summaries. */
  name: string | null;
}

/**
 * The Prisma enum value each lowercase record type stores as.
 *
 * Spelled out rather than upper-cased: the enum separates words with `_`, so
 * `fuel-event` upper-cased reads `FUEL-EVENT`, which Postgres never declared
 * and Prisma refuses — every note call on a fuel event or a maintenance
 * record answered 500. `event` and `fuel-event` collapse onto one value for
 * the same reason `auditTargetType` collapses them: both name the same
 * `Event` row, so both have to find the same notes.
 */
export function dbTargetType(type: RecordType): RecordTargetType {
  switch (type) {
    case 'trip':
      return 'TRIP';
    case 'activity':
      return 'ACTIVITY';
    case 'event':
    case 'fuel-event':
      return 'EVENT';
    case 'maintenance-record':
      return 'MAINTENANCE_RECORD';
    case 'vehicle':
      return 'VEHICLE';
    case 'report-template':
      return 'REPORT_TEMPLATE';
    case 'event-type':
      return 'EVENT_TYPE';
    case 'driver':
      return 'DRIVER';
  }
}

/** The AuditLog targetType each record type reads and writes. */
export function auditTargetType(type: RecordType): string {
  switch (type) {
    case 'trip':
      return 'trip';
    case 'activity':
      return 'activity';
    case 'event':
    case 'fuel-event':
      return 'event';
    case 'maintenance-record':
      return 'maintenance-record';
    case 'vehicle':
      return 'vehicle';
    case 'report-template':
      return 'report-template';
    case 'event-type':
      return 'event-type';
    case 'driver':
      return 'driver';
  }
}
