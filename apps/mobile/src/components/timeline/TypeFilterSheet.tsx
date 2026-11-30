import Ionicons from '@expo/vector-icons/Ionicons';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { useSheetChrome } from '@/components/ui';
import { useTabBarClearance } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import { eventLabel } from '@/lib/event';
import * as haptics from '@/lib/haptics';
import { Pressable, Text, View } from '@/tw';
import { AnimatedPressable, FadeIn, FadeOut } from '@/tw/animated';
import { FAMILIES, TRIPS } from './families';

/**
 * Choosing what the timeline shows.
 *
 * Twenty types is too many for a row of chips and too many for a flat list, so
 * they are grouped: tapping a group heading takes or leaves the whole group,
 * and the types underneath are there for the day somebody wants harsh braking
 * and nothing else. Nothing selected means everything — the honest default,
 * and the one state where the list is not quietly hiding anything.
 *
 * Deliberately not `BottomSheetModal`, for the reason `ActionSheet` gives: a
 * portal anchored at the provider never reaches the screen under native tabs,
 * because each tab is its own view controller.
 */

interface TypeFilterSheetProps {
  isOpen: boolean;
  selected: ReadonlySet<string>;
  onToggle: (value: string) => void;
  onToggleFamily: (types: readonly string[]) => void;
  onClear: () => void;
  onClose: () => void;
}

export function TypeFilterSheet({
  isOpen,
  selected,
  onToggle,
  onToggleFamily,
  onClear,
  onClose,
}: TypeFilterSheetProps) {
  const sheet = useRef<BottomSheet>(null);
  const chrome = useSheetChrome();
  const palette = usePalette();
  const clearance = useTabBarClearance();
  const { t } = useTranslation();

  useEffect(() => {
    if (isOpen) sheet.current?.snapToIndex(0);
    else sheet.current?.close();
  }, [isOpen]);

  const handleChange = useCallback(
    (index: number) => {
      // Reported as -1 once it has finished leaving, including when it was
      // thrown down rather than closed in code.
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
          accessibilityLabel={t('timeline.typesTitle')}
        />
      )}

      <BottomSheet
        ref={sheet}
        index={-1}
        snapPoints={['72%']}
        enablePanDownToClose
        onChange={handleChange}
        backgroundStyle={chrome.background}
        handleComponent={null}
        containerStyle={StyleSheet.absoluteFill}
      >
        <View className="px-5 pt-2.5">
          <View
            className="mb-3 h-1 w-9 self-center rounded-full"
            style={{ backgroundColor: chrome.handle.backgroundColor }}
          />
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-headline font-semibold text-surface-900 dark:text-surface-100">
              {t('timeline.typesTitle')}
            </Text>
            <Pressable
              className="min-h-[44px] justify-center px-2 active:opacity-60"
              onPress={() => {
                haptics.selection();
                onClear();
              }}
              disabled={selected.size === 0}
              accessibilityRole="button"
              accessibilityLabel={t('timeline.showAll')}
            >
              <Text
                className={`text-subhead font-medium ${
                  selected.size === 0
                    ? 'text-surface-400 dark:text-surface-600'
                    : 'text-primary-600 dark:text-primary-400'
                }`}
              >
                {t('timeline.showAll')}
              </Text>
            </Pressable>
          </View>
        </View>

        <BottomSheetScrollView contentContainerStyle={{ paddingBottom: clearance + 16 }}>
          <View className="px-5">
            {FAMILIES.map((family) => {
              const chosen = family.types.filter((type) => selected.has(type)).length;
              const isWhole = chosen === family.types.length;

              return (
                <View key={family.id} className="mb-4">
                  <Pressable
                    className="min-h-[44px] flex-row items-center justify-between active:opacity-60"
                    onPress={() => {
                      haptics.selection();
                      onToggleFamily(family.types);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isWhole }}
                  >
                    <Text className="text-footnote font-medium uppercase tracking-wide text-surface-500 dark:text-surface-400">
                      {t(family.labelKey as 'timeline.families.trips')}
                    </Text>
                    <Text className="text-subhead font-medium text-primary-600 dark:text-primary-400">
                      {isWhole ? t('common.none') : t('common.all')}
                    </Text>
                  </Pressable>

                  <View className="overflow-hidden rounded-card border border-surface-200 dark:border-surface-750">
                    {family.types.map((type, index) => {
                      const isSelected = selected.has(type);
                      return (
                        <Pressable
                          key={type}
                          className={`min-h-[48px] flex-row items-center bg-white px-4 py-2.5 active:bg-surface-100 dark:bg-surface-850 dark:active:bg-surface-800 ${
                            index === family.types.length - 1
                              ? ''
                              : 'border-b border-surface-200 dark:border-surface-750'
                          }`}
                          onPress={() => {
                            haptics.selection();
                            onToggle(type);
                          }}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: isSelected }}
                        >
                          <Text
                            className={`flex-1 text-body text-surface-900 dark:text-surface-100 ${
                              isSelected ? 'font-semibold' : ''
                            }`}
                          >
                            {type === TRIPS ? t('timeline.families.trips') : eventLabel(type)}
                          </Text>
                          {isSelected && (
                            <Ionicons name="checkmark" size={20} color={palette.accent} />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        </BottomSheetScrollView>
      </BottomSheet>
    </>
  );
}
