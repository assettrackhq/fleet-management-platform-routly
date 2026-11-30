/**
 * Diagnostic trouble codes in a raw telemetry message (#379).
 *
 * Teltonika trackers, through Flespi, carry them in `can.dtc`: an array whose
 * entries are objects (`{ standard: 'OBDII', code: 'P0420' }`, or
 * `{ standard: 'J1939', spn, fmi }` for a DM1 entry) or, in the older format,
 * plain strings. The BCE protocol reports a J1939 DM1 as flat
 * `can.j1939.dm1.dtc.spn` / `.fmi` parameters. A device sending its own
 * `obd_dtc` writes a string such as `P0420,P0171`.
 *
 * A message that carries no such parameter says nothing about faults and
 * returns null; one that carries an empty list says every fault is cleared.
 */

type DtcStandard = 'OBDII' | 'J1939';

export interface ParsedDtc {
  standard: DtcStandard;
  /** `P0420`, or `SPN110/FMI0` for J1939. */
  code: string;
  spn?: number;
  fmi?: number;
}

const LIST_PARAMETERS = ['can.dtc.objects', 'can.dtc', 'can.dtc.strings', 'obd_dtc', 'obd.dtc'];
const J1939_SPN = 'can.j1939.dm1.dtc.spn';
const J1939_FMI = 'can.j1939.dm1.dtc.fmi';

const OBD_CODE = /^[PCBU][0-3][0-9A-F]{3}$/;

const j1939 = (spn: number, fmi: number): ParsedDtc => ({
  standard: 'J1939',
  code: `SPN${spn}/FMI${fmi}`,
  spn,
  fmi,
});

function obd(value: unknown): ParsedDtc[] {
  if (typeof value !== 'string') return [];
  return value
    .split(/[\s,;]+/)
    .map((part) => part.trim().toUpperCase())
    .filter((part) => OBD_CODE.test(part))
    .map((code) => ({ standard: 'OBDII' as const, code }));
}

const whole = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;

function entry(value: unknown): ParsedDtc[] {
  if (typeof value === 'string') return obd(value);
  if (!value || typeof value !== 'object') return [];

  const { standard, code, spn, fmi } = value as Record<string, unknown>;
  const spnValue = whole(spn);
  const fmiValue = whole(fmi);
  if (String(standard).toUpperCase() === 'J1939' || spnValue !== null) {
    return spnValue !== null && fmiValue !== null ? [j1939(spnValue, fmiValue)] : [];
  }
  return obd(code);
}

const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : [value]);

/** The fault codes a message reports, or null when it carries no fault parameter. */
export function parseDtcs(raw: Record<string, unknown>): ParsedDtc[] | null {
  const found = new Map<string, ParsedDtc>();
  let carried = false;

  for (const name of LIST_PARAMETERS) {
    if (!Object.hasOwn(raw, name) || raw[name] === null) continue;
    carried = true;
    for (const dtc of asList(raw[name]).flatMap(entry)) found.set(dtc.code, dtc);
  }

  if (Object.hasOwn(raw, J1939_SPN) && Object.hasOwn(raw, J1939_FMI)) {
    carried = true;
    const spns = asList(raw[J1939_SPN]);
    const fmis = asList(raw[J1939_FMI]);
    spns.forEach((spn, index) => {
      const spnValue = whole(spn);
      const fmiValue = whole(fmis[index]);
      if (spnValue !== null && fmiValue !== null) {
        const dtc = j1939(spnValue, fmiValue);
        found.set(dtc.code, dtc);
      }
    });
  }

  return carried ? [...found.values()] : null;
}
