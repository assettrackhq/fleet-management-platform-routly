import { cssInterop } from 'nativewind';
import { Pressable } from 'react-native';
import Animated from 'react-native-reanimated';

/**
 * Reanimated's components, and how to style them.
 *
 * `AnimatedView` takes a `style` and nothing else. It is deliberately not
 * registered with `cssInterop`: that registration maps `className` onto the
 * `style` prop, which is the prop Reanimated is already driving, and the two
 * do not survive each other — a registered animated view silently ignored
 * everything passed in `style`. Every skeleton in the app drew nothing, the
 * offline banner had no background or position, and a segmented control's
 * selected pill never appeared, all for that one reason.
 *
 * So: put the animation on `AnimatedView` with a plain style, and the classes
 * on an ordinary `View` inside or around it. Ordinary views take both happily.
 *
 * `AnimatedPressable` is registered, because a pressable's classes carry its
 * pressed state and there is nothing else to hang them on. It is only ever
 * given an entering animation, never an animated style.
 */

export const AnimatedView = Animated.View;
export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

cssInterop(AnimatedPressable, { className: 'style' });

export {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
