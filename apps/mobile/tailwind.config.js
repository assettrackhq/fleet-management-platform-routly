/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // `ThemeProvider` calls `colorScheme.set()` so that choosing Dark in Settings
  // reaches the `dark:` classes and not only the values this app passes around
  // itself. NativeWind only allows that in class mode: left at the default,
  // `media`, native quietly ignores the call and the web build throws on the
  // first render — "Cannot manually set color scheme, as dark mode is type
  // 'media'" — which is what an unconfigured flag looks like when it finally
  // reaches a platform that checks. `set('system')` still follows the device.
  darkMode: 'class',
  theme: {
    extend: {
      /**
       * FleetSight's palette, as the web app has it in `@routly/tokens`, in
       * the shades a native app needs — React Native has no custom properties
       * and no theme swap, so a role is a pair of classes, `bg-white
       * dark:bg-surface-850`, rather than one token. `apps/docs/docs/mobile/design.md` has the
       * role table; `src/design/colors.ts` holds the same values for the props
       * that take a colour rather than a class.
       *
       * No comments inside a family: `statusColors.test.ts` reads the shades
       * out of this file to check every class names one that exists.
       */
      colors: {
        // The accent — FleetSight's blue, oklch(0.54 0.22 260). A link, the
        // selected tab, the one control that navigates. 600 in light, 400 in
        // dark, where 600 falls under AA on the card.
        primary: {
          50: '#eef4ff',
          100: '#dce8ff',
          200: '#bdd5ff',
          300: '#8fb8fc',
          400: '#5598f9',
          500: '#2b7bf2',
          600: '#0063eb',
          700: '#0050c2',
          800: '#08429a',
          900: '#0d397a',
          950: '#0b244c',
        },
        // The four signal colours. 600 is the light-theme value, measured
        // against a white card; 400 the dark one, against surface-850. 500 is
        // a fill that has to read on either — a dot, a bar.
        success: {
          400: '#3cc96a',
          500: '#16a34a',
          600: '#006d23',
        },
        warning: {
          400: '#fcb442',
          500: '#e89d00',
          600: '#825200',
        },
        danger: {
          400: '#ff534b',
          500: '#e5322d',
          600: '#cd171e',
        },
        info: {
          400: '#59aaf8',
          600: '#1b69ad',
        },
        // Status colours come from @routly/shared (VehicleStatusColors), so a
        // vehicle is the same colour here as on the web. A parked vehicle is
        // not a problem; a silent one is — hence grey and red, not the other
        // way round, which is how they were once swapped here.
        vehicle: {
          moving: '#22c55e',
          parked: '#9ca3af',
          idle: '#eab308',
          offline: '#ef4444',
        },
        // The neutral ramp the whole interface is built out of. Chroma zero —
        // FleetSight's grounds carry no hue, so the only colour on a screen of
        // fleet data is the colour that means something. The dark end is
        // layered page 950, card 850, muted fill 800, hairline 750, control
        // outline 700; the light end page 100, hairline 200, outline 300. 550
        // is the light secondary text, a step below 500 so it clears AA on its
        // own wash; 500 stays the dark theme's furniture grey.
        surface: {
          50: '#fafafa',
          100: '#f2f2f2',
          200: '#e5e5e5',
          300: '#d4d4d4',
          400: '#a1a1a1',
          500: '#696969',
          550: '#606060',
          600: '#525252',
          700: '#424242',
          750: '#303030',
          800: '#242424',
          850: '#1a1a1a',
          900: '#171717',
          950: '#0f0f0f',
        },
      },
      /**
       * The type scale, in iOS terms.
       *
       * Sizes are the platform's own — body is 17pt, not the web's 16 — so the
       * app reads as native rather than as a page. Each entry carries its line
       * height; nothing should be setting one by hand.
       */
      fontSize: {
        display: ['34px', { lineHeight: '40px', letterSpacing: '-0.8px' }],
        title: ['28px', { lineHeight: '34px', letterSpacing: '-0.6px' }],
        headline: ['19px', { lineHeight: '24px', letterSpacing: '-0.3px' }],
        body: ['17px', { lineHeight: '23px', letterSpacing: '-0.2px' }],
        callout: ['16px', { lineHeight: '21px', letterSpacing: '-0.2px' }],
        subhead: ['15px', { lineHeight: '20px', letterSpacing: '-0.1px' }],
        footnote: ['13px', { lineHeight: '18px' }],
        caption: ['12px', { lineHeight: '16px' }],
        micro: ['11px', { lineHeight: '14px', letterSpacing: '0.1px' }],
      },
      /**
       * FleetSight's radius ladder: 8 for a chip or a small tile, 12 for a
       * card, a field or a row group, 16 for something floating, 20 for a
       * sheet's top corners. `rounded-full` is the pill every button, chip
       * and segmented control wears.
       */
      borderRadius: {
        chip: '8px',
        card: '12px',
        float: '16px',
        sheet: '20px',
      },
      spacing: {
        18: '4.5rem',
        88: '22rem',
      },
    },
  },
  plugins: [],
};
