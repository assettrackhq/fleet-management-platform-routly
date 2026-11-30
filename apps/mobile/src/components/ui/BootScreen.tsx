import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, View } from '@/tw';
import {
  AnimatedView,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from '@/tw/animated';
import { LOGO_CHALK, LOGO_INK, LOGO_LIME, LogoCore, LogoRing } from './Logo';

/**
 * The first screen, while the stored session is read.
 *
 * It is the launch image continued rather than a new screen: the same near-black
 * plate, the same mark at the same size in the same place, so the handover from
 * the system's splash is a mark that starts turning rather than a cut to a grey
 * spinner on a white page, which is what was there before.
 *
 * The size is not a guess: it is `expo-splash-screen`'s `imageWidth` from
 * `app.json`, which is the box the launch screen centres the mark in. Get it
 * wrong and the mark jumps the moment the splash is dismissed, which is the one
 * thing a continuation must not do.
 *
 * The ring turns and the rest stays put, which is why `Logo` publishes them
 * separately. Nothing here reports progress, because nothing here knows any:
 * what is being waited on is a keychain read that either answers at once or is
 * answering now, and a bar that pretends to measure it would be a lie drawn at
 * 60 frames a second.
 */

/** `expo.plugins['expo-splash-screen'].imageWidth` in `app.json`. */
const MARK_SIZE = 220;

const SWEEP_TRACK = 120;
const SWEEP_BAR = 44;

export function BootScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isReduced = useReducedMotion();

  // The launch screen has the same box whatever the phone, but it must still
  // fit a small one with room on either side.
  const markSize = Math.min(MARK_SIZE, Math.round(width * 0.56));

  const turn = useSharedValue(0);
  const breath = useSharedValue(0);
  const arrival = useSharedValue(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    arrival.value = withDelay(180, withTiming(1, { duration: 420 }));
    if (isReduced) return;

    turn.value = withRepeat(withTiming(1, { duration: 7000, easing: Easing.linear }), -1, false);
    breath.value = withRepeat(
      withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.quad) }),
      -1,
      true
    );
    sweep.value = withDelay(
      360,
      withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.cubic) }), -1, false)
    );
  }, [arrival, breath, isReduced, sweep, turn]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.value * 360}deg` }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.05 + breath.value * 0.07,
    transform: [{ scale: 0.94 + breath.value * 0.12 }],
  }));

  const arrivalStyle = useAnimatedStyle(() => ({
    opacity: arrival.value,
    transform: [{ translateY: (1 - arrival.value) * 10 }],
  }));

  const sweepStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -SWEEP_BAR + sweep.value * (SWEEP_TRACK + SWEEP_BAR) }],
  }));

  return (
    <View
      style={[styles.screen, { backgroundColor: LOGO_INK }]}
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
    >
      <View className="flex-1 items-center justify-center">
        <View style={{ width: markSize, height: markSize }}>
          <AnimatedView
            style={[styles.glow, { backgroundColor: LOGO_LIME, borderRadius: markSize }, glowStyle]}
          />
          <AnimatedView style={[StyleSheet.absoluteFill, ringStyle]}>
            <LogoRing size={markSize} />
          </AnimatedView>
          <View style={StyleSheet.absoluteFill}>
            <LogoCore size={markSize} />
          </View>
        </View>
      </View>

      <AnimatedView style={[styles.footer, { paddingBottom: insets.bottom + 56 }, arrivalStyle]}>
        <View className="items-center">
          <Text
            className="mb-4 text-footnote font-medium uppercase tracking-widest"
            style={{ color: LOGO_CHALK, opacity: 0.55 }}
          >
            Routly
          </Text>
          <View
            className="overflow-hidden rounded-full"
            style={{ width: SWEEP_TRACK, height: 2, backgroundColor: `${LOGO_CHALK}1a` }}
          >
            <AnimatedView
              style={[
                styles.sweep,
                { width: isReduced ? SWEEP_TRACK : SWEEP_BAR, backgroundColor: LOGO_LIME },
                isReduced ? undefined : sweepStyle,
              ]}
            />
          </View>
        </View>
      </AnimatedView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // Behind the mark and wider than it, so the ring sits in a glow rather than
  // on a hard edge. Inset is negative because the glow overflows its parent.
  glow: { position: 'absolute', top: '-18%', right: '-18%', bottom: '-18%', left: '-18%' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  sweep: { height: 2, borderRadius: 2 },
});
