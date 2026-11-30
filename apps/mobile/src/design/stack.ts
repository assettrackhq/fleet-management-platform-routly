import type { Stack } from 'expo-router';
import type { ComponentProps } from 'react';
import { paletteFor } from './colors';

/**
 * What every stack in this app is configured with.
 *
 * All four of them said the same two things — draw no header, paint the page —
 * in four copies of the same file. They are one line each now, which also
 * means the page colour cannot end up different in one tab.
 *
 * Headers are off because screens draw their own (`ScreenHeader`); leaving the
 * native one on put two titles on every root screen, and a stack header cannot
 * sit over a full-bleed map. The back swipe belongs to the stack and is
 * unaffected.
 */
type StackScreenOptions = NonNullable<ComponentProps<typeof Stack>['screenOptions']>;

export function stackScreenOptions(isDark: boolean): StackScreenOptions {
  return {
    headerShown: false,
    contentStyle: { backgroundColor: paletteFor(isDark).page },
  };
}
