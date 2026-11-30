import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * The Routly mark: a dashed ring for the track, the route drawn across it, a
 * filled dot where the route ends and a white one where it began.
 *
 * Same geometry as the app icon, in the same 40-unit box — see
 * `scripts/build-icons.mjs`, which draws the launcher icon, the adaptive
 * foreground, the favicon and the splash from it. Two copies of a shape is one
 * more than anybody wants, but the other copy has to be a PNG that Expo can
 * read at build time, and this one has to be a component, so the honest thing
 * is to say where the other one is.
 *
 * It carries its own plate rather than sitting on a themed one: the mark is
 * drawn for a near-black background and reads as an accident on a light card.
 *
 * The ring and what sits inside it are also published separately, each in its
 * own canvas, because `BootScreen` turns the ring and leaves the rest still.
 * They are the same elements `Logo` composes, not a second drawing of them.
 */

const INK = '#0a0a0b';
const LIME = '#caff00';
const RING = '#2a2a2e';
const CHALK = '#fafafa';

interface LogoProps {
  size?: number;
}

/** The dashed outer ring — the track the route is drawn across. */
function RingShape() {
  return (
    <Circle
      cx={20}
      cy={20}
      r={14}
      fill="none"
      stroke={LIME}
      strokeWidth={2}
      strokeDasharray="6 3"
    />
  );
}

/** Everything inside the ring: the inner circle, the route and its two ends. */
function CoreShape() {
  return (
    <>
      <Circle cx={20} cy={20} r={9} fill="none" stroke={RING} strokeWidth={1.5} />
      <Path
        d="M13 23 16 18 24 21 27 16"
        fill="none"
        stroke={LIME}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={27} cy={16} r={2.5} fill={LIME} />
      <Circle cx={13} cy={23} r={1.5} fill={CHALK} />
    </>
  );
}

export function Logo({ size = 64 }: LogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Rect width={40} height={40} rx={9} fill={INK} />
      <RingShape />
      <CoreShape />
    </Svg>
  );
}

/** The ring alone, on a transparent canvas, so a caller can rotate it. */
export function LogoRing({ size = 64 }: LogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <RingShape />
    </Svg>
  );
}

/** What the ring encloses, on a transparent canvas, to lay over a turning one. */
export function LogoCore({ size = 64 }: LogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <CoreShape />
    </Svg>
  );
}

/** The plate both the icon and the splash are drawn on. */
export const LOGO_INK = INK;
export const LOGO_LIME = LIME;
export const LOGO_CHALK = CHALK;
