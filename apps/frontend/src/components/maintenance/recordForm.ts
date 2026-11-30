import type { RecordForm } from '@/components/maintenance/schemas';
import type { MaintenanceRecordView } from '@/lib/api';
import { toDateInputValue } from '@/lib/dates';

/** What a new journal row starts from: a plan being completed, or a blank row. */
export interface RecordPreset {
  vehicleId: string;
  planId: string | null;
  name: string;
  odometerKm: number | null;
  engineHours: number | null;
}

export function fromRecord(record: MaintenanceRecordView): RecordForm {
  return {
    vehicleId: record.vehicleId,
    planId: record.planId,
    name: record.name,
    performedAt: toDateInputValue(new Date(record.performedAt)),
    odometerKm: record.odometerKm,
    engineHours: record.engineHours,
    vendor: record.vendor,
    location: record.location,
    currency: record.currency,
    notes: record.notes,
    manualCost: record.items.length === 0 && record.cost !== null ? Number(record.cost) : null,
    items: record.items.map((item) => ({
      kind: item.kind as 'PART' | 'LABOUR',
      description: item.description,
      partNumber: item.partNumber,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    })),
  };
}

export function fromPreset(preset: RecordPreset): RecordForm {
  return {
    vehicleId: preset.vehicleId,
    planId: preset.planId,
    name: preset.name,
    performedAt: toDateInputValue(new Date()),
    odometerKm: preset.odometerKm === null ? null : Math.round(preset.odometerKm),
    engineHours: preset.engineHours === null ? null : Math.round(preset.engineHours * 10) / 10,
    vendor: null,
    location: null,
    currency: null,
    notes: null,
    manualCost: null,
    items: [],
  };
}
