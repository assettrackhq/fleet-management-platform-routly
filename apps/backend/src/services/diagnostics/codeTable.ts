import type { ParsedDtc } from './parse.js';

/**
 * What a code means (#379): the generic OBD-II codes fleets meet most, and the
 * J1939 parameters and failure modes a DM1 names. Short descriptions written
 * for this table, not a copy of SAE J2012 or J1939-73, which are copyrighted;
 * a code outside it is stored without a description rather than guessed at.
 */
const OBD: Record<string, string> = {
  P0016: 'Crankshaft and camshaft position correlation (bank 1 sensor A)',
  P0087: 'Fuel rail pressure too low',
  P0088: 'Fuel rail pressure too high',
  P0101: 'Mass air flow sensor range or performance',
  P0102: 'Mass air flow sensor circuit low',
  P0103: 'Mass air flow sensor circuit high',
  P0107: 'Manifold pressure sensor circuit low',
  P0108: 'Manifold pressure sensor circuit high',
  P0112: 'Intake air temperature sensor circuit low',
  P0113: 'Intake air temperature sensor circuit high',
  P0117: 'Coolant temperature sensor circuit low',
  P0118: 'Coolant temperature sensor circuit high',
  P0121: 'Throttle or pedal position sensor range or performance',
  P0128: 'Coolant temperature below thermostat regulating temperature',
  P0130: 'Oxygen sensor circuit (bank 1 sensor 1)',
  P0171: 'System too lean (bank 1)',
  P0172: 'System too rich (bank 1)',
  P0174: 'System too lean (bank 2)',
  P0175: 'System too rich (bank 2)',
  P0190: 'Fuel rail pressure sensor circuit',
  P0201: 'Injector circuit, cylinder 1',
  P0202: 'Injector circuit, cylinder 2',
  P0203: 'Injector circuit, cylinder 3',
  P0204: 'Injector circuit, cylinder 4',
  P0234: 'Turbocharger overboost condition',
  P0299: 'Turbocharger underboost condition',
  P0300: 'Random or multiple cylinder misfire detected',
  P0301: 'Cylinder 1 misfire detected',
  P0302: 'Cylinder 2 misfire detected',
  P0303: 'Cylinder 3 misfire detected',
  P0304: 'Cylinder 4 misfire detected',
  P0325: 'Knock sensor circuit',
  P0335: 'Crankshaft position sensor circuit',
  P0340: 'Camshaft position sensor circuit',
  P0401: 'Exhaust gas recirculation flow insufficient',
  P0402: 'Exhaust gas recirculation flow excessive',
  P0420: 'Catalyst efficiency below threshold (bank 1)',
  P0430: 'Catalyst efficiency below threshold (bank 2)',
  P0441: 'Evaporative emission control system incorrect purge flow',
  P0442: 'Evaporative emission control system small leak',
  P0455: 'Evaporative emission control system large leak',
  P0480: 'Cooling fan 1 control circuit',
  P0500: 'Vehicle speed sensor',
  P0505: 'Idle control system',
  P0507: 'Idle speed higher than expected',
  P0562: 'System voltage low',
  P0563: 'System voltage high',
  P0571: 'Brake switch circuit',
  P0600: 'Serial communication link',
  P0606: 'Control module processor fault',
  P0700: 'Transmission control system',
  P0715: 'Turbine or input speed sensor circuit',
  P0730: 'Incorrect gear ratio',
  P2002: 'Diesel particulate filter efficiency below threshold (bank 1)',
  P2031: 'Exhaust gas temperature sensor circuit (bank 1 sensor 2)',
  P20EE: 'SCR NOx catalyst efficiency below threshold (bank 1)',
  P2263: 'Turbocharger boost system performance',
  U0100: 'Lost communication with the engine control module',
  U0121: 'Lost communication with the anti-lock brake system module',
};

const SPN: Record<number, string> = {
  84: 'Vehicle speed',
  91: 'Accelerator pedal position',
  94: 'Fuel delivery pressure',
  98: 'Engine oil level',
  100: 'Engine oil pressure',
  102: 'Boost pressure',
  105: 'Intake manifold temperature',
  110: 'Engine coolant temperature',
  111: 'Coolant level',
  157: 'Fuel rail pressure',
  158: 'Battery potential (switched)',
  168: 'Battery potential',
  171: 'Ambient air temperature',
  174: 'Fuel temperature',
  175: 'Engine oil temperature',
  190: 'Engine speed',
  523: 'Transmission current gear',
  597: 'Brake switch',
  1761: 'Exhaust fluid (AdBlue) tank level',
  3031: 'Exhaust fluid tank temperature',
  3216: 'Aftertreatment NOx sensor (upstream)',
  3226: 'Aftertreatment NOx sensor (downstream)',
};

const FMI: Record<number, string> = {
  0: 'data valid but above normal range (most severe)',
  1: 'data valid but below normal range (most severe)',
  2: 'data erratic, intermittent or incorrect',
  3: 'voltage above normal or shorted high',
  4: 'voltage below normal or shorted low',
  5: 'current below normal or open circuit',
  6: 'current above normal or grounded circuit',
  7: 'mechanical system not responding',
  8: 'abnormal frequency or pulse width',
  9: 'abnormal update rate',
  10: 'abnormal rate of change',
  11: 'root cause not known',
  12: 'bad device or component',
  13: 'out of calibration',
  14: 'special instructions',
  15: 'data valid but above normal range (least severe)',
  16: 'data valid but above normal range (moderate)',
  17: 'data valid but below normal range (least severe)',
  18: 'data valid but below normal range (moderate)',
  19: 'network data received in error',
  20: 'data drifted high',
  21: 'data drifted low',
  31: 'condition exists',
};

/** A code's meaning, or null when the table does not know it. */
export function describeDtc(dtc: ParsedDtc): string | null {
  if (dtc.standard === 'OBDII') return OBD[dtc.code] ?? null;

  const parameter = dtc.spn === undefined ? undefined : SPN[dtc.spn];
  const mode = dtc.fmi === undefined ? undefined : FMI[dtc.fmi];
  if (!parameter) return null;
  return mode ? `${parameter}: ${mode}` : parameter;
}
