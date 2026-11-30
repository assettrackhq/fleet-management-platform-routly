import type { TFunction } from 'i18next';
import { Wrench } from 'lucide-react';
import { type RecordDescriptor, type RecordSection, RelatedChip } from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import type { MaintenanceRecordView } from '@/lib/api';
import { DATE_NUMERIC, formatDateTime, formatNumber } from '@/lib/locale';
import { MaintenanceRecordHome, type RecordEditing } from './MaintenanceRecordHome';

export function recordCost(record: MaintenanceRecordView): string | null {
  if (record.cost === null) return null;
  return `${formatNumber(Number(record.cost), { maximumFractionDigits: 2 })} ${record.currency}`;
}

export function recordVehicleName(record: MaintenanceRecordView): string | null {
  return record.vehicle ? record.vehicle.name || record.vehicle.plateNumber : null;
}

export function sectionsOf(t: TFunction, record: MaintenanceRecordView, planLabel: string | null) {
  const vehicleName = recordVehicleName(record);
  const general: RecordSection = {
    title: t('records.sections.general'),
    defaultOpen: true,
    fields: [
      {
        label: t('common.vehicle'),
        value: vehicleName && (
          <RelatedChip type="vehicle" id={record.vehicleId} label={vehicleName} />
        ),
      },
      { label: t('maintenance.recordPlan'), value: planLabel },
      {
        label: t('maintenance.performedAt'),
        value: formatDateTime(new Date(record.performedAt), DATE_NUMERIC),
      },
      {
        label: t('maintenance.odometerKm'),
        value: record.odometerKm === null ? null : formatNumber(Math.round(record.odometerKm)),
      },
      {
        label: t('maintenance.engineHours'),
        value: record.engineHours === null ? null : formatNumber(Math.round(record.engineHours)),
      },
      { label: t('maintenance.performer'), value: record.vendor },
      { label: t('maintenance.place'), value: record.location },
      { label: t('maintenance.cost'), value: recordCost(record) },
      {
        label: t('maintenance.attachmentsTitle'),
        value: record.attachments.length > 0 ? String(record.attachments.length) : null,
      },
      { label: t('maintenance.planNotes'), value: record.notes, wide: true },
    ],
  };
  const items: RecordSection = {
    title: t('maintenance.itemsTitle'),
    fields: record.items.map((item, index) => ({
      label: `${index + 1}. ${item.description}`,
      value: `${formatNumber(Number(item.quantity))} × ${formatNumber(Number(item.unitPrice), {
        maximumFractionDigits: 2,
      })}`,
    })),
  };
  return items.fields.length > 0 ? [general, items] : [general];
}

/**
 * A journal row in the record shell: its fields on Home, edited in place
 * there, then its history (status, cost edits, documents) and notes.
 */
export function describeMaintenanceRecord(
  t: TFunction,
  record: MaintenanceRecordView,
  editing: RecordEditing
): RecordDescriptor {
  const planName = editing.plans.find((plan) => plan.id === record.planId)?.name ?? null;
  const planLabel = record.planId ? planName : t('maintenance.unplanned');
  const sections = sectionsOf(t, record, planLabel);
  const vehicleName = recordVehicleName(record);
  const date = formatDateTime(new Date(record.performedAt), DATE_NUMERIC);
  return {
    icon: <Wrench className="size-5" />,
    title: record.name,
    subtitle: vehicleName ? `${vehicleName} · ${date}` : date,
    record: { type: 'maintenance', id: record.id },
    sections,
    home: () => (
      <MaintenanceRecordHome key={record.id} record={record} sections={sections} {...editing} />
    ),
    tabs: [
      {
        id: 'timeline',
        label: t('records.timelineTitle'),
        render: () => <RecordTimeline type="maintenance-record" id={record.id} />,
      },
      {
        id: 'notes',
        label: t('records.notesTitle'),
        render: () => <RecordNotes type="maintenance-record" id={record.id} />,
      },
    ],
  };
}
