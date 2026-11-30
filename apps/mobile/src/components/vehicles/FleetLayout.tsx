import BottomSheet from '@gorhom/bottom-sheet';
import type { ReactNode, RefObject } from 'react';
import { StyleSheet } from 'react-native';
import { useSheetChrome } from '@/components/ui';
import { useTabBarClearance } from '@/design/layout';
import { View } from '@/tw';
import { FleetSurface } from './FleetSurface';

/**
 * Where the list goes.
 *
 * On a phone it rides over the map in a sheet, which is how a small screen
 * shows two things at once: the reader chooses which of them is in front by
 * dragging. On a tablet — or a phone turned sideways — both fit, so the list
 * stands beside the map and neither has to be moved out of the way.
 *
 * Both arrangements are given the same parts. The difference is which of them
 * is a surface the list has to negotiate with, which is what `FleetSurface`
 * tells the list and its search field.
 */

interface FleetLayoutProps {
  map: ReactNode;
  /** Floats over the map, so it belongs to whichever box the map is in. */
  controls: ReactNode;
  list: ReactNode;
  /** The group picker, over everything. */
  overlay: ReactNode;
  topInset: number;
}

interface PanelProps extends FleetLayoutProps {
  width: number;
}

export function FleetPanelLayout({ map, controls, list, overlay, topInset, width }: PanelProps) {
  const clearance = useTabBarClearance();

  return (
    <View className="flex-1 flex-row bg-surface-100 dark:bg-surface-950">
      <View
        className="border-r border-surface-200 bg-surface-100 dark:border-surface-750 dark:bg-surface-950"
        // The tab bar floats over this column as well, and nothing inserts a
        // content inset for a list that is not inside a sheet.
        style={{ width, paddingTop: topInset + 8, paddingBottom: clearance }}
      >
        <FleetSurface value={false}>{list}</FleetSurface>
      </View>

      <View className="flex-1">
        {map}
        {controls}
      </View>

      {overlay}
    </View>
  );
}

interface SheetProps extends FleetLayoutProps {
  sheetRef: RefObject<BottomSheet | null>;
  /** All in points, so the inset the map is told about is where the sheet is. */
  detents: number[];
  onDetentChange: (index: number) => void;
}

export function FleetSheetLayout({
  map,
  controls,
  list,
  overlay,
  topInset,
  sheetRef,
  detents,
  onDetentChange,
}: SheetProps) {
  const chrome = useSheetChrome();

  return (
    <View className="flex-1 bg-surface-100 dark:bg-surface-950">
      {map}

      {/* A floating header lifts itself above the screen it sits on, which is
          right over a map and wrong under a sheet: raised, the three buttons
          stayed on top of the list and overlapped the Vehicles/Drivers control
          as the sheet came up. Held in a stacking context of its own they still
          cover the map — they are drawn after it — and the sheet, drawn after
          them, covers them as it rises over the map they belong to.

          The box has to fill the screen. Left to flow it is a row of no height
          at the end of a column, and the header inside it, positioned against
          the box rather than the screen, lands at the bottom behind the sheet
          instead of at the top over the map. */}
      <View style={[StyleSheet.absoluteFill, { zIndex: 0 }]} pointerEvents="box-none">
        {controls}
      </View>

      <BottomSheet
        ref={sheetRef}
        index={1}
        snapPoints={detents}
        topInset={topInset}
        enableDynamicSizing={false}
        backgroundStyle={chrome.background}
        handleIndicatorStyle={chrome.handle}
        onChange={onDetentChange}
      >
        {list}
      </BottomSheet>

      {overlay}
    </View>
  );
}
