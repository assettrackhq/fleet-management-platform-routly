import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * The taps the phone gives back.
 *
 * Every call is fire-and-forget: a haptic is a courtesy, and an interface that
 * awaits one — or that throws when the hardware has none — has the priority
 * backwards. Android below the vibration permission and the web build both
 * simply do nothing.
 *
 * The vocabulary is deliberately small. Reaching for a heavier impact to mean
 * "this mattered more" is how an app ends up buzzing constantly and getting
 * turned off in system settings.
 */

const isSupported = Platform.OS === 'ios' || Platform.OS === 'android';

function fire(run: () => Promise<void>): void {
  if (!isSupported) return;
  void run().catch(() => {});
}

/** Moving between options: a filter chip, a segment, a picker row. */
export function selection(): void {
  fire(() => Haptics.selectionAsync());
}

/** Committing something: a sheet snapping open, a button that acts. */
export function impact(): void {
  fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

/** The request landed. */
export function success(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

/** The request did not land. */
export function error(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}
