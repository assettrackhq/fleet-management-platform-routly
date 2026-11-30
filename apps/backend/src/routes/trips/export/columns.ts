import { reimbursementFor, sumMoney } from '../../../lib/money.js';
import type { ExportTrip } from '../../../services/trips/export.js';

interface TripExportColumn {
  key: string;
  label: string;
  value: (trip: ExportTrip) => string;
}

const day = (date: Date) => date.toISOString().split('T')[0] ?? '';

/**
 * Every column an export can carry, keyed like the logbook's table columns so
 * the client can send its visible keys as they are. A key outside this list
 * is dropped: the list is what bounds which fields an export can read.
 */
const COLUMNS: TripExportColumn[] = [
  { key: 'date', label: 'Date', value: (trip) => day(trip.startTime) },
  { key: 'startTime', label: 'Start', value: (trip) => trip.startTime.toISOString() },
  { key: 'endTime', label: 'End', value: (trip) => trip.endTime.toISOString() },
  { key: 'vehicle', label: 'Vehicle', value: (trip) => trip.Vehicle.name },
  { key: 'plate', label: 'Plate', value: (trip) => trip.Vehicle.plateNumber },
  { key: 'driver', label: 'Driver', value: (trip) => trip.Driver?.name ?? '' },
  { key: 'from', label: 'Start Address', value: (trip) => trip.startAddress || '' },
  { key: 'to', label: 'End Address', value: (trip) => trip.endAddress || '' },
  { key: 'distance', label: 'Distance (km)', value: (trip) => trip.distance.toFixed(2) },
  {
    key: 'duration',
    label: 'Duration (min)',
    value: (trip) => Math.round(trip.duration / 60).toString(),
  },
  { key: 'maxSpeed', label: 'Max Speed (km/h)', value: (trip) => trip.maxSpeed.toFixed(0) },
  { key: 'avgSpeed', label: 'Avg Speed (km/h)', value: (trip) => trip.avgSpeed.toFixed(0) },
  {
    key: 'fuelUsed',
    label: 'Fuel Used (L)',
    value: (trip) => trip.fuelUsed?.toFixed(2) ?? '',
  },
  { key: 'tripType', label: 'Type', value: (trip) => trip.tripType },
  { key: 'tripCategory', label: 'Category', value: (trip) => trip.tripCategory || '' },
  {
    key: 'expenses',
    label: 'Expenses',
    value: (trip) => sumMoney(trip.TripExpense.map((e) => e.amount)).toFixed(2),
  },
  {
    key: 'mileageRate',
    label: 'Mileage Rate',
    value: (trip) => trip.mileageRate?.toFixed(2) || '',
  },
  {
    key: 'reimbursement',
    label: 'Reimbursement',
    value: (trip) => (reimbursementFor(trip.distance, trip.mileageRate) ?? 0).toFixed(2),
  },
];

const BY_KEY = new Map(COLUMNS.map((column) => [column.key, column]));

/** What an export without a column list carries, as it always has. */
const DEFAULT_TRIP_EXPORT_KEYS = [
  'date',
  'vehicle',
  'plate',
  'from',
  'to',
  'distance',
  'duration',
  'tripType',
  'tripCategory',
  'expenses',
  'mileageRate',
  'reimbursement',
];

/** The requested columns in their order, unknown and repeated keys dropped. */
export function pickTripExportColumns(keys: string[] | undefined): TripExportColumn[] {
  const known = [...new Set(keys ?? [])].flatMap((key) => BY_KEY.get(key) ?? []);
  if (known.length > 0) return known;
  return DEFAULT_TRIP_EXPORT_KEYS.flatMap((key) => BY_KEY.get(key) ?? []);
}

/** One row of cells keyed by column, for the CSV builder and the PDF table. */
export function tripExportRow(trip: ExportTrip, columns: TripExportColumn[]) {
  return Object.fromEntries(columns.map((column) => [column.key, column.value(trip)]));
}
