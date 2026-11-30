/**
 * The demo's maintenance shapes: what `data.ts` seeds and the handlers move.
 * Kept apart from the seed so the fixtures read as data, not as declarations.
 */

export type Status = 'OK' | 'DUE_SOON' | 'OVERDUE';

export interface DemoPlan {
  id: string;
  vehicleId: string;
  name: string;
  notes?: string | null;
  intervalKm: number | null;
  intervalHours: number | null;
  intervalDays: number | null;
  leadKm?: number | null;
  leadHours?: number | null;
  leadDays?: number | null;
  lastServiceAt: string | null;
  lastServiceKm: number | null;
  lastServiceHours: number | null;
  odometerKm: number;
  engineHours: number;
  isEnabled: boolean;
  /** Set when the plan was stamped from a template. */
  sourceTemplateId?: string | null;
  /** Where the calendar counts from while nothing has been serviced. */
  createdAt: string;
  /**
   * The origin the plan was made with (the backend's `origin*` columns): an
   * axis no journal row speaks to falls back here. Taken on first use.
   */
  origin?: { at: string | null; km: number | null; hours: number | null };
}

interface DemoRecordItem {
  id: string;
  kind: 'PART' | 'LABOUR';
  description: string;
  partNumber: string | null;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
}

interface DemoAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface DemoRecord {
  id: string;
  vehicleId: string;
  planId: string | null;
  name: string;
  performedAt: string;
  odometerKm: number | null;
  engineHours: number | null;
  cost: string | null;
  currency: string;
  vendor: string | null;
  notes?: string | null;
  /** DETECTED rows come from a maintenance event; absent means COMPLETED. */
  status?: 'DETECTED' | 'COMPLETED';
  location: string | null;
  items: DemoRecordItem[];
  attachments: DemoAttachment[];
  /** The author: a USER may edit and delete only their own rows. */
  createdById: string | null;
}

/** A reusable plan shape; applying it stamps `sourceTemplateId` on the plans. */
export interface DemoTemplate {
  id: string;
  groupId: string | null;
  name: string;
  notes: string | null;
  intervalKm: number | null;
  intervalHours: number | null;
  intervalDays: number | null;
  leadKm: number | null;
  leadHours: number | null;
  leadDays: number | null;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}
