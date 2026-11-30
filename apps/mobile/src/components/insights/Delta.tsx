import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { usePalette } from '@/design/usePalette';
import { changeBetween, formatChange } from '@/lib/change';
import { Text, View } from '@/tw';

/**
 * What a figure did against the period before it, drawn.
 *
 * A number on its own is not an insight. "16,398 L" answers nothing anybody
 * asked; "16,398 L, a tenth more than last week" is the whole reason the screen
 * was opened, and it costs one line.
 *
 * The arrow follows the direction and the colour follows whether that
 * direction is good news, which are two different questions — see
 * `lib/change`, where both are decided.
 */

/** `+12%` → `12%`, `−4%` → `4%`, `×9.6` → `×9.6`. */
const stripSign = (label: string) => (/^[+−-]/.test(label) ? label.slice(1) : label);

interface DeltaProps {
  current?: number | null;
  previous?: number | null;
  /** A score, a rating. Defaults to false — most of these are consumption. */
  higherIsBetter?: boolean;
  /** Renders the words rather than the chip, for a line of running text. */
  size?: 'chip' | 'inline';
}

export function Delta({ current, previous, higherIsBetter = false, size = 'chip' }: DeltaProps) {
  const palette = usePalette();
  const { t } = useTranslation();
  const change = changeBetween(current, previous, higherIsBetter);

  if (change.kind === 'unknown') return null;

  if (change.kind === 'unchanged') {
    return (
      <Text className="text-caption text-surface-500 dark:text-surface-400">
        {t('insights.unchanged')}
      </Text>
    );
  }

  const { isUp, isGood } = change;
  const label = formatChange(change.percent);
  const tint = isGood ? palette.success : palette.danger;

  if (size === 'inline') {
    return (
      <Text
        className={`text-footnote font-medium ${
          isGood ? 'text-success-600 dark:text-success-400' : 'text-danger-600 dark:text-danger-400'
        }`}
      >
        {label}
      </Text>
    );
  }

  return (
    <View
      className={`flex-row items-center self-start rounded-full px-1.5 py-0.5 ${
        isGood
          ? 'bg-success-600/10 dark:bg-success-400/15'
          : 'bg-danger-600/10 dark:bg-danger-400/15'
      }`}
      accessibilityLabel={t(isUp ? 'insights.deltaUp' : 'insights.deltaDown', { value: label })}
    >
      <Ionicons name={isUp ? 'arrow-up' : 'arrow-down'} size={11} color={tint} />
      <Text
        className={`ml-0.5 text-caption font-semibold ${
          isGood ? 'text-success-600 dark:text-success-400' : 'text-danger-600 dark:text-danger-400'
        }`}
      >
        {/* The arrow already says the direction, so the sign in front of the
            number is dropped — but only when it is a sign. A runaway rise is
            written as a multiple, and taking its first character off turned
            "×9.6" into "9.6", which reads as nine-point-six per cent. */}
        {stripSign(label)}
      </Text>
    </View>
  );
}
