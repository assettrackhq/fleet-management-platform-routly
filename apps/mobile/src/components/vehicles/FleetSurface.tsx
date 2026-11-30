import { BottomSheetFlatList, BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { cssInterop } from 'nativewind';
import { createContext, useContext } from 'react';
import { FlatList as PlainFlatList, TextInput as PlainTextInput } from '@/tw';

/**
 * Which surface the fleet list is standing on.
 *
 * On a phone it rides in a sheet over the map, and a sheet needs its own list
 * and its own text field: both of them talk to the sheet so a drag scrolls the
 * rows once it is open and lifts the sheet when it is not, and so focusing the
 * search box moves the sheet instead of letting the keyboard cover it.
 *
 * On a tablet the list stands beside the map in a panel, where there is no
 * sheet to talk to — and `BottomSheetTextInput` outside a sheet does not
 * degrade, it throws. So the surface is a context the three parts of the list
 * read rather than a prop threaded through all of them.
 */

const InSheet = createContext(true);

export const FleetSurface = InSheet.Provider;

export function useFleetList() {
  return useContext(InSheet) ? BottomSheetFlatList : PlainFlatList;
}

export function useFleetSearchInput() {
  return useContext(InSheet) ? BottomSheetTextInput : PlainTextInput;
}

// The sheet's input is a component NativeWind does not know, so `className`
// would be accepted and dropped — the same registration `tw/index.tsx` does.
// React Native's own `TextInput` it already knows.
cssInterop(BottomSheetTextInput, { className: 'style' });
