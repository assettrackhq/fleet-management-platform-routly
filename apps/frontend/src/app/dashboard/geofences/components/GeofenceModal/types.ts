import { GeoJSONPolygonSchema } from '@routly/shared';
import { z } from 'zod';
import type { GeofenceDetailResponse, GeofenceInput } from '@/lib/api/geofences';
import { nameField, nullableString, optionalNumber } from '@/lib/validation';

/**
 * A number field that may be left blank. An emptied `<input>` gives `''`, and
 * `z.coerce.number()` reads that as 0 — so clearing the dwell field failed its
 * minimum of 1 and blocked the save with no message anywhere on the form.
 * Blank means "not set" here, as it does before the field is touched.
 *
 * Range checks come from `optionalNumber` in `@/lib/validation`; the
 * preprocess keeps the `''` -> null mapping and coerces numeric strings,
 * because `<input>` values arrive as strings and plain `z.number()` rejects
 * them.
 */
const optionalFormNumber = (opts: Parameters<typeof optionalNumber>[0]) =>
  z.preprocess((value) => {
    if (value === '') return null;
    if (typeof value === 'string' && value.trim() !== '') {
      const coerced = Number(value);
      return Number.isNaN(coerced) ? value : coerced;
    }
    return value;
  }, optionalNumber(opts));

const DWELL = {
  min: { value: 1, message: 'validation.dwellRange' },
  max: { value: 1440, message: 'validation.dwellRange' },
  int: true,
};

export const geofenceFormSchema = z.object({
  name: nameField(),
  description: nullableString(500),
  type: z.enum(['POLYGON', 'CIRCLE']),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  category: z.enum([
    'DEPOT',
    'WAREHOUSE',
    'CUSTOMER',
    'WORK_SITE',
    'GAS_STATION',
    'SERVICE_CENTER',
    'REST_AREA',
    'NO_GO_ZONE',
    'DANGER_ZONE',
    'SCHOOL_ZONE',
    'TERRITORY',
    'CUSTOM',
  ]),
  speedLimit: optionalFormNumber({
    min: { value: 0, message: 'validation.notNegative' },
    max: { value: 300, message: 'validation.speedLimitMax' },
    int: true,
  }),
  alertOnEnter: z.boolean(),
  alertOnExit: z.boolean(),
  alertMinDwell: optionalFormNumber(DWELL),
  alertMaxDwell: optionalFormNumber(DWELL),
  applyToAll: z.boolean(),
  groupId: nullableString(),
  centerLat: optionalFormNumber({
    min: { value: -90, message: 'validation.latRange' },
    max: { value: 90, message: 'validation.latRange' },
  }),
  centerLon: optionalFormNumber({
    min: { value: -180, message: 'validation.lonRange' },
    max: { value: 180, message: 'validation.lonRange' },
  }),
  radius: optionalFormNumber({
    min: { value: 10, message: 'validation.radiusRange' },
    max: { value: 100000, message: 'validation.radiusRange' },
  }),
  // GeoJSON Polygon for POLYGON geofences (set via the map editor, not a text
  // input). The shared schema, not `z.any()`: a ring the map drew but never
  // closed fails here, on the form, rather than as a 400 after save.
  geometry: GeoJSONPolygonSchema.nullish(),
});

/**
 * What the form holds while you are typing, and what it produces on submit.
 *
 * `speedLimit` is a coerced number, so the two genuinely differ: the input
 * side accepts the string an `<input>` gives you, the output side is the number
 * the API wants. @hookform/resolvers v5 stopped conflating them, so `useForm`
 * has to be told both — the input as its field type, the output as what
 * `handleSubmit` hands the callback.
 */
export type GeofenceFormInput = z.input<typeof geofenceFormSchema>;
export type GeofenceFormData = z.output<typeof geofenceFormSchema>;

export interface GeofenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  geofence?: GeofenceDetailResponse;
  onSubmit: (data: GeofenceInput) => Promise<void>;
  isLoading?: boolean;
}

export const DEFAULT_FORM_VALUES: GeofenceFormData = {
  name: '',
  description: null,
  type: 'CIRCLE',
  color: '#3B82F6',
  category: 'CUSTOM',
  speedLimit: null,
  alertOnEnter: true,
  alertOnExit: true,
  alertMinDwell: null,
  alertMaxDwell: null,
  applyToAll: true,
  groupId: null,
  centerLat: null,
  centerLon: null,
  radius: 500,
  geometry: null,
};
