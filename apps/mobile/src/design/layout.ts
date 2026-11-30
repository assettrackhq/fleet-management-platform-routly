import { useMemo } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type StatColumns, statColumnsFor } from './grid';

/**
 * How much room there is, and what that means.
 *
 * Every screen in this app was written for one shape of phone. On an iPad the
 * fleet list became a sheet across a metre of glass, a reading column ran the
 * full 1024 points, and a two-up grid of figures left two thirds of the row
 * empty. On an iPhone SE the sheet's peek detent — a fixed 30% — clipped its
 * own filters. Neither is a styling accident; both come from the layout being
 * decided at author time rather than asked at render time.
 *
 * The breakpoint is width, not device class. A phone held sideways and a small
 * tablet held upright are the same problem, and asking `Platform.isPad` gets
 * the first one wrong and an iPad in Slide Over wrong in the other direction.
 *
 * The numbers follow Material's window size classes, which Apple's size
 * classes agree with closely enough that one set serves both platforms.
 */

type WindowSize = 'compact' | 'medium' | 'expanded';

/**
 * The strip at the bottom of the screen the tab bar has, measured from the
 * bottom edge to the top of the bar.
 *
 * On iOS the bar floats over the screen's whole height, so anything that ends
 * up under it is not only hidden but untappable — it is a native view above
 * everything React Native draws, and it takes the touch. It also covers the
 * home indicator itself, which is why the safe-area inset is not added to
 * this: doing that put a hand's width of empty screen between a sheet and the
 * bar it was supposed to be standing on.
 *
 * Android's bar is laid out rather than floating, so the screen already ends
 * above it and only the gesture bar is left to clear.
 */
const IOS_TAB_BAR = 76;

export function useTabBarClearance(): number {
  const insets = useSafeAreaInsets();
  return Platform.OS === 'ios' ? IOS_TAB_BAR : insets.bottom;
}

/**
 * Below this a list beside a map leaves neither enough room, so the list goes
 * over the map in a sheet instead. Above it, both fit side by side — which is
 * every tablet upright, and every phone turned sideways, where the sheet is
 * the worse answer anyway because there is no height left to pull it into.
 */
const SIDE_BY_SIDE = 640;

/** A line of text stops being readable long before a tablet runs out of width. */
const READING_WIDTH = 640;

/** How wide the fleet list is when it stands beside the map rather than over it. */
const PANEL_WIDTH = 380;

/**
 * Text is being scaled above this, so a layout that assumed one line has to
 * reflow: a figure and its change chip stop fitting side by side, and a label
 * truncated to one line starts losing words rather than characters.
 *
 * Any scaling at all counts. Somebody who has turned the text up has already
 * accepted a longer screen, and a layout that only reflows at the accessibility
 * sizes spends the whole ordinary range — L through XXXL, which is where nearly
 * everybody who changes this setting ends up — shrinking the one thing on the
 * card worth reading.
 */
const UNSCALED = 1;

export interface Layout {
  width: number;
  height: number;
  size: WindowSize;
  /** A phone held upright: one column, sheets rather than panels. */
  isCompact: boolean;
  /** Enough width for the fleet list to stand beside the map. */
  isSideBySide: boolean;
  /** What the fleet list is given when it stands beside the map. */
  panelWidth: number;
  /** Caps a reading column so it does not run the whole width of a tablet. */
  contentWidth: number;
  /** How much larger than L the reader has asked their text to be. */
  fontScale: number;
  /** The reader has turned the text up; one-line layouts have to reflow. */
  isTextScaled: boolean;
  /** Figures across a row: two on a phone, four where each still has room. */
  statColumns: StatColumns;
}

/**
 * What a control 36 points tall adds to reach a 44-point touch target.
 *
 * Both platforms ask for roughly this much — 44 points on iOS, 48dp on Android
 * — and both mean the area that answers a finger, not the area that is drawn.
 * Apple's own segmented control is 32 points tall. So the compact controls in
 * this app keep the height they are drawn at and grow the part that listens,
 * which is the only one of the two the reader's finger knows about.
 *
 * Vertical only: these controls sit in a row, and horizontal slop would take
 * the tap meant for the chip beside them.
 */
export const COMPACT_HIT_SLOP = { top: 4, bottom: 4 } as const;

export function useLayout(): Layout {
  // `fontScale` is the Dynamic Type multiplier, and it is live: iOS posts a
  // multiplier change when the reader moves the slider in Settings and React
  // Native turns that into a dimensions update, so a screen laid out from this
  // reflows while it is open rather than at the next cold start.
  const { width, height, fontScale } = useWindowDimensions();

  return useMemo(() => {
    const size: WindowSize = width < 600 ? 'compact' : width < 840 ? 'medium' : 'expanded';
    const isSideBySide = width >= SIDE_BY_SIDE;
    const contentWidth = Math.min(width, READING_WIDTH);

    return {
      width,
      height,
      size,
      isCompact: size === 'compact',
      isSideBySide,
      panelWidth: Math.min(PANEL_WIDTH, Math.round(width * 0.42)),
      contentWidth,
      fontScale,
      isTextScaled: fontScale > UNSCALED,
      // At the accessibility sizes this is what drops a phone to one figure
      // per row, which is the only arrangement left that fits.
      statColumns: statColumnsFor(contentWidth, fontScale),
    };
  }, [width, height, fontScale]);
}

/**
 * The padding a scrolling screen's content is laid out with.
 *
 * The cap and the centring are the point: without them a card on a 13-inch
 * iPad is a metre-wide strip with one line of text in it. `page` is the usual
 * one; `list` leaves the vertical padding to the rows, and `flush` is for the
 * screens whose rows run to the edge.
 *
 * The bottom clears the tab bar, which floats over the last stretch of every
 * screen. Twenty-four points did not, so each screen ended underneath it —
 * and on a screen whose content nearly fits, that is indistinguishable from
 * scrolling being broken: there is nothing left to scroll to, and the last
 * rows simply cannot be reached.
 */
export function usePageContent(variant: 'page' | 'list' | 'flush' = 'page') {
  const { contentWidth } = useLayout();
  const clearance = useTabBarClearance();

  return useMemo(
    () => ({
      ...(variant === 'page'
        ? { padding: 16 }
        : variant === 'list'
          ? { paddingHorizontal: 16 }
          : null),
      paddingBottom: clearance + 24,
      width: '100%' as const,
      maxWidth: contentWidth,
      alignSelf: 'center' as const,
    }),
    [variant, contentWidth, clearance]
  );
}

/**
 * What a full-width row has to add to line up with the capped column.
 *
 * A horizontal scroller cannot be capped — the cap would clip it — so the
 * chips above a list are pushed in by the same amount the column is inset
 * instead, and start where its cards start.
 */
export function useGutter(): number {
  const { width, contentWidth } = useLayout();
  return Math.max(0, Math.round((width - contentWidth) / 2));
}
