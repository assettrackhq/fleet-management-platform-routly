import type { paths } from '@routly/sdk';

// NOTE: kept hand-written — the SDK serves `definitions` as an untyped record,
// while the mapping screens narrow on `definition.type` and read per-type fields.
export type SensorDefinition =
  | {
      type: 'measurement';
      sources: string[];
      unit?: string;
      scale: number;
      offset: number;
      calibration?: { raw: number; value: number }[];
    }
  | { type: 'digital'; sources: string[]; bit?: number; invert: boolean }
  | { type: 'state'; sources: string[]; states: Record<string, string> }
  | { type: 'virtual'; expr: string };

// NOTE: kept hand-written — tied to the hand-written `SensorDefinition` above.
export type SensorDefinitions = Record<string, SensorDefinition>;

// NOTE: kept hand-written — tied to the hand-written `SensorDefinitions` above.
interface StoredMapping {
  trackerType: string;
  organizationId: string | null;
  definitions: SensorDefinitions;
  updatedAt: string;
}

// NOTE: kept hand-written — deriving it from the SDK would pull the untyped
// `definitions` record in through `system`/`organization`.
export interface TrackerMapping {
  trackerType: string;
  /** What every fleet inherits. Absent until a super admin writes one. */
  system?: StoredMapping;
  /** This fleet's overrides, merged over the system rung by sensor name. */
  organization?: StoredMapping;
}

export type SensorPreviewRow =
  paths['/v1/admin/sensor-mappings/preview']['post']['responses'][200]['content']['application/json']['data'][number];
