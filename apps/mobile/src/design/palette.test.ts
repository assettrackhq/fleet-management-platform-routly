import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { paletteFor } from './colors';

/**
 * The two places a colour is named have to agree.
 *
 * Anything styled with a class reads `tailwind.config.js`; anything that
 * takes a value — a switch's track, an icon's fill, a map layer's paint —
 * reads `colors.ts` through `usePalette()`. Neither the compiler nor the
 * linter has an opinion about a hex code, so a shade fixed in one file and
 * forgotten in the other split screens into two greys. This fails instead.
 *
 * The values are FleetSight's (`packages/tokens/tokens.json`); NativeWind on
 * native has no CSS custom properties, so they are written out per theme here
 * rather than referenced. Same pattern as `statusColors.test.ts`.
 */

const config = createRequire(import.meta.url)('../../tailwind.config.js') as {
  theme: {
    extend: {
      colors: Record<string, Record<string | number, string>>;
    };
  };
};

const { surface, primary, success, warning, danger, info } = config.theme.extend.colors;

describe('light palette', () => {
  const light = paletteFor(false);

  it('paints the neutral ramp from the surface scale', () => {
    expect(light.page).toBe(surface[100]);
    expect(light.card).toBe('#ffffff');
    expect(light.fill).toBe(surface[100]);
    expect(light.hairline).toBe(surface[200]);
    expect(light.control).toBe(surface[300]);
    expect(light.text).toBe(surface[900]);
    expect(light.textSecondary).toBe(surface[550]);
    expect(light.textFaint).toBe(surface[400]);
    expect(light.ink).toBe(surface[900]);
    expect(light.grabber).toBe(surface[300]);
    expect(light.skeleton).toBe(surface[200]);
  });

  it('reads the accent and the signals from their scales', () => {
    expect(light.accent).toBe(primary[600]);
    expect(light.success).toBe(success[600]);
    expect(light.warning).toBe(warning[600]);
    expect(light.danger).toBe(danger[600]);
    expect(light.info).toBe(info[600]);
  });
});

describe('dark palette', () => {
  const dark = paletteFor(true);

  it('paints the neutral ramp from the surface scale', () => {
    expect(dark.page).toBe(surface[950]);
    expect(dark.card).toBe(surface[850]);
    expect(dark.fill).toBe(surface[800]);
    expect(dark.hairline).toBe(surface[750]);
    expect(dark.control).toBe(surface[700]);
    expect(dark.text).toBe(surface[100]);
    expect(dark.textSecondary).toBe(surface[400]);
    expect(dark.textFaint).toBe(surface[500]);
    expect(dark.ink).toBe(surface[100]);
    expect(dark.grabber).toBe(surface[700]);
    expect(dark.skeleton).toBe(surface[800]);
  });

  it('reads the accent and the signals from their scales', () => {
    expect(dark.accent).toBe(primary[400]);
    expect(dark.success).toBe(success[400]);
    expect(dark.warning).toBe(warning[400]);
    expect(dark.danger).toBe(danger[400]);
    expect(dark.info).toBe(info[400]);
  });
});
