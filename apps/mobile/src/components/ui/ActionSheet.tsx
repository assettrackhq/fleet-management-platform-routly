import Ionicons from '@expo/vector-icons/Ionicons';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { useTabBarClearance } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';
import { AnimatedPressable, FadeIn, FadeOut } from '@/tw/animated';
import { useSheetChrome } from './useSheetChrome';

/**
 * Choosing one of a few things.
 *
 * A real sheet, so the throw-down gesture people reach for before they look
 * for a Cancel button actually works, and driven by `isOpen` rather than by a
 * ref the caller has to hold.
 *
 * Deliberately not `BottomSheetModal`. That version renders through a portal
 * anchored at the provider, which sits above the tab navigator — and the tabs
 * are the platform's own, so each one is a separate view controller and a
 * portal outside them never reaches the screen. Every picker in the app opened
 * to nothing. This renders inside the screen that owns it, which costs an
 * absolutely positioned overlay and nothing else.
 *
 * The dimming is ours rather than `BottomSheetBackdrop`, which renders nothing
 * for a sheet used this way — leaving the screen behind both undimmed and
 * live, so a tap meant for the sheet opened whatever was underneath it.
 */

export interface ActionSheetOption<T extends string> {
  value: T;
  label: string;
  /** A second line, for options whose name does not explain them. */
  description?: string;
}

interface ActionSheetProps<T extends string> {
  isOpen: boolean;
  title: string;
  options: ReadonlyArray<ActionSheetOption<T>>;
  selected?: T;
  /** Blocks input while a choice is being saved. */
  isSaving?: boolean;
  onSelect: (value: T) => void;
  onClose: () => void;
}

export function ActionSheet<T extends string>({
  isOpen,
  title,
  options,
  selected,
  isSaving,
  onSelect,
  onClose,
}: ActionSheetProps<T>) {
  const sheet = useRef<BottomSheet>(null);
  const chrome = useSheetChrome();
  const palette = usePalette();
  const clearance = useTabBarClearance();

  useEffect(() => {
    if (isOpen) sheet.current?.snapToIndex(0);
    else sheet.current?.close();
  }, [isOpen]);

  const handleChange = useCallback(
    (index: number) => {
      // Reported as -1 once it has finished leaving, including when it was
      // thrown down rather than closed in code. Without this the caller's
      // state stays open and the sheet cannot be opened again.
      if (index === -1 && isOpen) onClose();
    },
    [isOpen, onClose]
  );

  return (
    <>
      {isOpen && (
        <AnimatedPressable
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(180)}
          style={StyleSheet.absoluteFill}
          className="bg-black/40"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={title}
        />
      )}

      <BottomSheet
        ref={sheet}
        index={-1}
        enableDynamicSizing
        enablePanDownToClose
        onChange={handleChange}
        backgroundStyle={chrome.background}
        // The library's own grabber never drew, which left the title against
        // the sheet's top edge. Ours is in the content, where its spacing is
        // measured in the same eights as everything else here.
        handleComponent={null}
        // Over the screen rather than in its flow; `index={-1}` keeps it out of
        // the way of touches while it is closed. `containerStyle`, not `style` —
        // the latter is the sheet's own body, and filling that stretched it to
        // the whole screen, which took the backdrop with it.
        containerStyle={StyleSheet.absoluteFill}
      >
        <BottomSheetView>
          {/* The sheet runs to the bottom of the screen and the tab bar
              floats over its last stretch. Clearing exactly the bar means the
              rows all stay tappable while the sheet still reads as passing
              under it — lifting the whole sheet instead left a visible band of
              dimmed screen between the two. */}
          <View className="px-5 pt-2.5" style={{ paddingBottom: clearance + 8 }}>
            <View
              className="mb-3 h-1 w-9 self-center rounded-full"
              style={{ backgroundColor: chrome.handle.backgroundColor }}
            />

            <Text className="mb-3 text-headline font-semibold text-surface-900 dark:text-surface-100">
              {title}
            </Text>

            {/* One grouped list, as FleetSight draws a menu: a hairline round
                the group and between the rows, and the chosen one marked by
                its check and its weight rather than by a coloured block. */}
            <View className="overflow-hidden rounded-card border border-surface-200 dark:border-surface-750">
              {options.map((option, index) => {
                const isSelected = option.value === selected;
                return (
                  <Pressable
                    key={option.value}
                    className={`min-h-[52px] flex-row items-center bg-white px-4 py-3 active:bg-surface-100 dark:bg-surface-850 dark:active:bg-surface-800 ${
                      index === options.length - 1
                        ? ''
                        : 'border-b border-surface-200 dark:border-surface-750'
                    }`}
                    disabled={isSaving}
                    onPress={() => {
                      haptics.selection();
                      onSelect(option.value);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected, disabled: isSaving }}
                  >
                    <View className="flex-1">
                      <Text
                        className={`text-body text-surface-900 dark:text-surface-100 ${
                          isSelected ? 'font-semibold' : ''
                        }`}
                      >
                        {option.label}
                      </Text>
                      {option.description && (
                        <Text className="text-footnote text-surface-500 dark:text-surface-400">
                          {option.description}
                        </Text>
                      )}
                    </View>
                    {isSelected && <Ionicons name="checkmark" size={20} color={palette.accent} />}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </BottomSheetView>
      </BottomSheet>
    </>
  );
}
