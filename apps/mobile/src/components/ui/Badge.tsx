import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { View as RNView } from 'react-native';
import { Text, View, type ViewProps } from '@/tw';

/**
 * A compact status or category marker — FleetSight's chip.
 *
 * Square-cornered rather than a pill. A fully rounded chip reads as a tag you
 * could dismiss or a filter you could tap, and on this screen the pills are
 * exactly those things; the state of a vehicle is neither.
 *
 * Tinted, not filled: the signal colour for the text, a wash of itself behind.
 * Filling the chip with the signal colour forces a text colour that only works
 * in one theme, and the signal colours are already measured against the card
 * for both — a 10–15% wash barely moves that ratio.
 */
const badgeVariants = cva('flex-row items-center rounded-md', {
  variants: {
    variant: {
      default: 'bg-surface-100 dark:bg-surface-800',
      primary: 'bg-primary-600/10 dark:bg-primary-400/15',
      success: 'bg-success-600/10 dark:bg-success-400/15',
      warning: 'bg-warning-600/10 dark:bg-warning-400/15',
      danger: 'bg-danger-600/10 dark:bg-danger-400/15',
      outline: 'border border-surface-200 bg-transparent dark:border-surface-750',
    },
    size: {
      sm: 'px-1.5 py-0.5',
      md: 'px-2 py-0.5',
      lg: 'px-2.5 py-1',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'md',
  },
});

const badgeTextVariants = cva('font-medium', {
  variants: {
    variant: {
      default: 'text-surface-600 dark:text-surface-400',
      primary: 'text-primary-600 dark:text-primary-400',
      success: 'text-success-600 dark:text-success-400',
      warning: 'text-warning-600 dark:text-warning-400',
      danger: 'text-danger-600 dark:text-danger-400',
      outline: 'text-surface-600 dark:text-surface-400',
    },
    size: {
      sm: 'text-micro',
      md: 'text-caption',
      lg: 'text-footnote',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'md',
  },
});

export interface BadgeProps extends ViewProps, VariantProps<typeof badgeVariants> {
  label: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Badge = forwardRef<RNView, BadgeProps>(
  ({ label, variant, size, leftIcon, rightIcon, className, ...props }, ref) => (
    <View ref={ref} className={badgeVariants({ variant, size, className })} {...props}>
      {leftIcon && <View className="mr-1">{leftIcon}</View>}
      <Text className={badgeTextVariants({ variant, size })}>{label}</Text>
      {rightIcon && <View className="ml-1">{rightIcon}</View>}
    </View>
  )
);

Badge.displayName = 'Badge';

// The three severities a notification can carry. A four-level
// critical/high/medium/low scale is never sent by anything.
export interface SeverityBadgeProps extends Omit<BadgeProps, 'variant' | 'label'> {
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
}

const severityConfig = {
  CRITICAL: { variant: 'danger' as const, key: 'alerts.critical' as const },
  WARNING: { variant: 'warning' as const, key: 'alerts.warning' as const },
  INFO: { variant: 'primary' as const, key: 'alerts.info' as const },
};

export const SeverityBadge = forwardRef<RNView, SeverityBadgeProps>(
  ({ severity, ...props }, ref) => {
    const { t } = useTranslation();
    const config = severityConfig[severity];
    return <Badge ref={ref} variant={config.variant} label={t(config.key)} {...props} />;
  }
);

SeverityBadge.displayName = 'SeverityBadge';

// Status dot indicator
export interface StatusDotProps extends ViewProps {
  status: 'moving' | 'parked' | 'idle' | 'offline';
  size?: 'sm' | 'md' | 'lg';
  pulse?: boolean;
}

const statusColors = {
  moving: 'bg-vehicle-moving',
  parked: 'bg-vehicle-parked',
  idle: 'bg-vehicle-idle',
  offline: 'bg-vehicle-offline',
};

const dotSizes = {
  sm: 'w-1.5 h-1.5',
  md: 'w-2 h-2',
  lg: 'w-2.5 h-2.5',
};

export const StatusDot = forwardRef<RNView, StatusDotProps>(
  ({ status, size = 'md', pulse, className, ...props }, ref) => (
    <View
      ref={ref}
      className={['rounded-full', statusColors[status], dotSizes[size], className]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  )
);

StatusDot.displayName = 'StatusDot';
