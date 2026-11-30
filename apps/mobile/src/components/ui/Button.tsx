import Ionicons from '@expo/vector-icons/Ionicons';
import { cva, type VariantProps } from 'class-variance-authority';
import type { Ref } from 'react';
import type { View as RNView } from 'react-native';
import type { Palette } from '@/design/colors';
import { usePalette } from '@/design/usePalette';
import { ActivityIndicator, Pressable, type PressableProps, Text, View } from '@/tw';

/**
 * FleetSight's pill.
 *
 * `primary` is ink — near-black on the light ground, near-white on the dark
 * one — rather than a brand colour: the accent is kept for the one thing that
 * is a link, so a screen's main action and its links never argue about which
 * blue is louder. `outline` is the card with a control outline, `secondary` a
 * muted fill, `ghost` nothing until it is pressed.
 *
 * `min-h-[44px]` is the touch target, not the look: `sm` draws smaller and
 * keeps the 44 a finger needs through its minimum height; `md` and `lg` clear
 * it on their padding alone. A minimum rather than a height, so a label at the
 * reader's largest text size grows the pill instead of being cut by it.
 */
const buttonVariants = cva('min-h-[44px] flex-row items-center justify-center rounded-full', {
  variants: {
    variant: {
      primary: 'bg-surface-900 active:opacity-85 dark:bg-surface-100',
      accent: 'bg-primary-600 active:opacity-85 dark:bg-primary-400',
      secondary:
        'bg-surface-100 active:bg-surface-200 dark:bg-surface-800 dark:active:bg-surface-750',
      outline:
        'border border-surface-300 bg-white active:bg-surface-100 dark:border-surface-700 dark:bg-surface-850 dark:active:bg-surface-800',
      ghost: 'bg-transparent active:bg-surface-100 dark:active:bg-surface-800',
      danger: 'bg-danger-600 active:opacity-85 dark:bg-danger-400',
    },
    size: {
      sm: 'px-3.5 py-2',
      md: 'px-5 py-2.5',
      lg: 'px-6 py-3.5',
      icon: 'min-w-[44px] p-2.5',
    },
  },
  defaultVariants: {
    variant: 'primary',
    size: 'md',
  },
});

const buttonTextVariants = cva('font-semibold', {
  variants: {
    variant: {
      primary: 'text-white dark:text-surface-900',
      accent: 'text-white dark:text-surface-950',
      secondary: 'text-surface-900 dark:text-surface-100',
      outline: 'text-surface-900 dark:text-surface-100',
      ghost: 'text-surface-900 dark:text-surface-100',
      danger: 'text-white dark:text-surface-950',
    },
    size: {
      sm: 'text-subhead',
      md: 'text-callout',
      lg: 'text-body',
      icon: 'text-body',
    },
  },
  defaultVariants: {
    variant: 'primary',
    size: 'md',
  },
});

type Variant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;

/** What a glyph inside the pill is drawn in — the label's colour, as a value. */
const GLYPH: Record<Variant, keyof Palette> = {
  primary: 'onInk',
  accent: 'onInk',
  secondary: 'text',
  outline: 'text',
  ghost: 'text',
  danger: 'onInk',
};

export interface ButtonProps
  extends Omit<PressableProps, 'children'>,
    VariantProps<typeof buttonVariants> {
  children?: React.ReactNode;
  title?: string;
  loading?: boolean;
  /** A glyph before the label, drawn in the label's colour for the variant. */
  icon?: keyof typeof Ionicons.glyphMap;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  ref?: Ref<RNView>;
}

/**
 * No `forwardRef`: since React 19 a ref is an ordinary prop.
 */
export function Button({
  children,
  title,
  variant,
  size,
  loading,
  icon,
  leftIcon,
  rightIcon,
  disabled,
  className,
  ref,
  ...props
}: ButtonProps) {
  const palette = usePalette();
  const isDisabled = disabled || loading;
  const glyph = palette[GLYPH[variant ?? 'primary']];

  return (
    <Pressable
      ref={ref}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={buttonVariants({
        variant,
        size,
        className: [className, isDisabled && 'opacity-50'].filter(Boolean).join(' '),
      })}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={glyph} />
      ) : (
        <>
          {icon && (
            <Ionicons
              name={icon}
              size={size === 'sm' ? 16 : 18}
              color={glyph}
              style={title || children ? { marginRight: 8 } : undefined}
            />
          )}
          {leftIcon && <View className="mr-2">{leftIcon}</View>}
          {title ? (
            <Text className={buttonTextVariants({ variant, size })}>{title}</Text>
          ) : (
            children
          )}
          {rightIcon && <View className="ml-2">{rightIcon}</View>}
        </>
      )}
    </Pressable>
  );
}
