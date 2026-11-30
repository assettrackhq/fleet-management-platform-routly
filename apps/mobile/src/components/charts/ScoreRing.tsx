import Svg, { Circle } from 'react-native-svg';
import i18n from '@/i18n';
import { Text, View } from '@/tw';

/**
 * A score out of a hundred, as a ring.
 *
 * The colour is the severity band the score falls into, not decoration: green,
 * amber and red are what the API grades it as, and they are the fastest part
 * of this to read. The number is inside the ring rather than beside it so the
 * whole thing is one glance.
 */

interface ScoreRingProps {
  /** Null means not scored — no trips in the window — which is not a zero. */
  score: number | null;
  color: string;
  size?: number;
  /** A word under the number — the band, usually. */
  caption?: string;
}

export function ScoreRing({ score, color, size = 120, caption }: ScoreRingProps) {
  const stroke = size * 0.09;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = score === null ? 0 : Math.max(0, Math.min(100, score));
  const filled = (clamped / 100) * circumference;

  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeOpacity={0.15}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${filled} ${circumference - filled}`}
          // Start at twelve o'clock rather than three.
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>

      <View className="absolute items-center">
        <Text
          className={`font-semibold ${
            score === null
              ? 'text-headline text-surface-500 dark:text-surface-400'
              : 'text-display text-surface-900 dark:text-surface-100'
          }`}
        >
          {score === null ? i18n.t('common.notAvailable') : Math.round(clamped)}
        </Text>
        {caption && (
          <Text className="text-caption text-surface-500 dark:text-surface-400">{caption}</Text>
        )}
      </View>
    </View>
  );
}
