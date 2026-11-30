import type { VehicleDetailSdkResponse, VehicleInput, VehicleListResponse } from '@/lib/api';

/** One row of the vehicles list. */
export type UnitRow = VehicleListResponse['data'][number];

/**
 * What the panel draws: the list row at once, the detail's extras (who
 * created it, the tracker) once the detail arrives.
 */
export type UnitRecord = UnitRow & Partial<Pick<VehicleDetailSdkResponse, 'createdBy' | 'device'>>;

export interface SectionProps {
  vehicle: UnitRecord;
  save: (patch: Partial<VehicleInput>) => Promise<unknown>;
}

/** An API date-time as a date input's day; '' for none. */
export const day = (value: string | null | undefined) => (value ? value.slice(0, 10) : '');

/** The DOM id a section index entry scrolls to. */
export const sectionAnchor = (id: string) => `unit-section-${id}`;
