export const iso = (d: Date) => d.toISOString();
export const minutesAgo = (n: number) => iso(new Date(Date.now() - n * 60_000));

/** Deterministic pick, so two loads of the demo tell the same story. */
export const pick = <T>(list: T[], seed: number): T => list[seed % list.length];
