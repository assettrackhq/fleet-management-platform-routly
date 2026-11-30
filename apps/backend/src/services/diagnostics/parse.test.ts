import { describe, expect, it } from 'vitest';
import { describeDtc } from './codeTable.js';
import { parseDtcs } from './parse.js';

describe('parseDtcs', () => {
  it('reads Teltonika OBD-II objects from can.dtc', () => {
    const raw = {
      'can.dtc': [
        { standard: 'OBDII', code: 'P0420' },
        { standard: 'OBDII', code: 'p0171' },
      ],
    };
    expect(parseDtcs(raw)).toEqual([
      { standard: 'OBDII', code: 'P0420' },
      { standard: 'OBDII', code: 'P0171' },
    ]);
  });

  it('reads the older string format and a comma separated obd_dtc', () => {
    expect(parseDtcs({ 'can.dtc': ['P0420', 'U0100'] })?.map((dtc) => dtc.code)).toEqual([
      'P0420',
      'U0100',
    ]);
    expect(parseDtcs({ obd_dtc: 'P0420, P0300 junk' })?.map((dtc) => dtc.code)).toEqual([
      'P0420',
      'P0300',
    ]);
  });

  it('reads J1939 DM1 entries, as objects and as BCE flat parameters', () => {
    const fromObject = parseDtcs({ 'can.dtc': [{ standard: 'J1939', spn: 110, fmi: 0 }] });
    const fromFlat = parseDtcs({
      'can.j1939.dm1.dtc.spn': [110, 3216],
      'can.j1939.dm1.dtc.fmi': [0, 4],
    });
    expect(fromObject).toEqual([{ standard: 'J1939', code: 'SPN110/FMI0', spn: 110, fmi: 0 }]);
    expect(fromFlat?.map((dtc) => dtc.code)).toEqual(['SPN110/FMI0', 'SPN3216/FMI4']);
  });

  it('tells a message without fault parameters from one reporting none', () => {
    expect(parseDtcs({ 'position.speed': 40 })).toBeNull();
    expect(parseDtcs({ 'can.dtc': [] })).toEqual([]);
  });

  it('drops values that are not codes', () => {
    expect(parseDtcs({ 'can.dtc': ['hello', 7, null, { standard: 'J1939', spn: 'x' }] })).toEqual(
      []
    );
  });
});

describe('describeDtc', () => {
  it('describes known codes and leaves unknown ones undescribed', () => {
    expect(describeDtc({ standard: 'OBDII', code: 'P0420' })).toMatch(/Catalyst/);
    expect(describeDtc({ standard: 'OBDII', code: 'P1234' })).toBeNull();
    expect(describeDtc({ standard: 'J1939', code: 'SPN110/FMI0', spn: 110, fmi: 0 })).toBe(
      'Engine coolant temperature: data valid but above normal range (most severe)'
    );
  });
});
