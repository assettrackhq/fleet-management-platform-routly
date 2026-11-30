import type { RecordPreset } from '@/components/maintenance/recordForm';
import type { RecordForm } from '@/components/maintenance/schemas';

/** A blank journal row, pinned to a vehicle when opened from its page. */
export function blankDraft(vehicleId = ''): RecordPreset {
  return { vehicleId, planId: null, name: '', odometerKm: null, engineHours: null };
}

/**
 * The form as the API takes it. An empty currency is left out, so the backend
 * falls back to the organisation's own rather than the form guessing one.
 */
export function toRecordPayload(form: RecordForm) {
  return {
    performedAt: new Date(`${form.performedAt}T12:00:00`).toISOString(),
    odometerKm: form.odometerKm,
    engineHours: form.engineHours,
    // The rows own the sum when there are any; the hand total otherwise.
    cost: form.items.length > 0 ? null : form.manualCost,
    ...(form.currency ? { currency: form.currency } : {}),
    vendor: form.vendor,
    notes: form.notes,
    location: form.location,
    items: form.items.map((item) => ({
      kind: item.kind,
      description: item.description,
      ...(item.partNumber ? { partNumber: item.partNumber } : {}),
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    })),
  };
}
