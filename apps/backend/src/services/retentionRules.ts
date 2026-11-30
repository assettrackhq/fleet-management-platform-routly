import type { PrismaClient } from '@prisma/client';

export interface RetentionRule {
  table: string;
  /** Null means kept for ever. */
  days: number | null;
  /** Why this window, in one line, for the screen that shows it. */
  reason: string;
  /**
   * The Prisma delegate this rule counts and prunes.
   *
   * On the rule rather than in a lookup table beside it. The two were separate
   * lists, and when `MaintenanceRecord` and `DeviceCommand` were given rules
   * nobody added them to the map: `delegateFor` returned `undefined` and the
   * retention screen answered 500 for everybody, on a path no test covered.
   * Here a rule without a delegate does not compile, and a delegate that is
   * not a model on the client does not compile either.
   */
  delegate: (prisma: PrismaClient) => unknown;
}

export const RETENTION_RULES: RetentionRule[] = [
  {
    table: 'ReportRun',
    delegate: (prisma) => prisma.reportRun,
    days: null,
    reason: 'Run metadata is permanent; the job sweeper clears only expired result payloads.',
  },
  {
    table: 'AuditLog',
    delegate: (prisma) => prisma.auditLog,
    days: 90,
    reason: 'Long enough for a quarterly security review to look back over itself.',
  },
  {
    table: 'WebhookDelivery',
    delegate: (prisma) => prisma.webhookDelivery,
    days: 30,
    reason: 'A delivery nobody chased inside a month is not going to be chased.',
  },
  {
    table: 'Notification',
    delegate: (prisma) => prisma.notification,
    days: 90,
    reason: 'Read or not, a three-month-old alert is history rather than a notice.',
  },
  {
    table: 'Alert',
    delegate: (prisma) => prisma.alert,
    days: 365,
    reason:
      'A year covers any argument about whether a vehicle was flagged; the panel shows open ones.',
  },
  {
    table: 'Event',
    delegate: (prisma) => prisma.event,
    days: null,
    reason: 'Every report and every score is computed from these. Kept.',
  },
  {
    table: 'Activity',
    delegate: (prisma) => prisma.activity,
    days: null,
    reason:
      'The intervals every report and score is computed from, trips among them: the fleet’s own record of where it went. Kept, like Event.',
  },
  {
    table: 'MaintenanceRecord',
    delegate: (prisma) => prisma.maintenanceRecord,
    days: null,
    reason: 'A vehicle’s service history: what a resale, a warranty or an audit asks for. Kept.',
  },
  {
    table: 'RecordNote',
    delegate: (prisma) => prisma.recordNote,
    days: null,
    reason:
      'Somebody’s words about a kept record. Pruning them by age would gut timelines while the records stand. Kept.',
  },
  {
    table: 'MaintenanceRecordItem',
    delegate: (prisma) => prisma.maintenanceRecordItem,
    days: null,
    reason: 'Positions of a kept record. Deleted with the record, never alone.',
  },
  {
    table: 'MaintenanceAttachment',
    delegate: (prisma) => prisma.maintenanceAttachment,
    days: null,
    reason: 'Receipts of a kept record. Deleted with the record, never alone.',
  },
  {
    table: 'DeviceCommand',
    delegate: (prisma) => prisma.deviceCommand,
    days: 365,
    reason: 'A year covers any question about who sent a command to a vehicle.',
  },
  {
    table: 'CalculatorState',
    delegate: (prisma) => prisma.calculatorState,
    days: 7,
    reason:
      'Redis forgets a device’s state after 36 hours, and so does the restore; a week is slack for a stuck row.',
  },
  {
    table: 'Telemetry',
    delegate: (prisma) => prisma.telemetry,
    // The same window ClickHouse enforces with a TTL, so the two telemetry
    // backends answer the same questions over the same history. Empty, and so
    // free, on deployments running TELEMETRY_BACKEND=clickhouse.
    days: 90,
    reason:
      'Ninety days of raw points, matching the ClickHouse TTL. Fuel figures are derived from them.',
  },
  {
    table: 'TelemetryHourly',
    delegate: (prisma) => prisma.telemetryHourly,
    days: 730,
    reason:
      'Two years of hourly rollups, matching the ClickHouse TTL. Vehicle-list stats and fuel buckets read them.',
  },
];
