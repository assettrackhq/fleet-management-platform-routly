import {
  type ComparisonOperator,
  EVENT_DOMAINS,
  type EventDomain,
  type SensorType,
  Severities,
  type Severity as SharedSeverity,
  type TriggerType as SharedTriggerType,
  TriggerTypes,
} from '@routly/shared';
import type { Badge } from '@routly/ui';
import type { ComponentProps } from 'react';

// Event Types admin page types

type BadgeVariant = NonNullable<ComponentProps<typeof Badge>['variant']>;

export const DOMAINS = EVENT_DOMAINS;

// Trigger types
export type TriggerType = SharedTriggerType;
export const TRIGGER_TYPES = TriggerTypes;

// Severity levels
export type Severity = SharedSeverity;
export const SEVERITIES = Severities;

/** The one severity-to-Badge map: LOW is quiet, MEDIUM and HIGH warn, CRITICAL is an error. */
export const SEVERITY_BADGE_VARIANT: Record<Severity, BadgeVariant> = {
  LOW: 'secondary',
  MEDIUM: 'warning',
  HIGH: 'warning',
  CRITICAL: 'destructive',
};

// Comparison operators, as every trigger config states them (@routly/shared).
export const COMPARISON_OPERATORS = [
  { value: 'gt', labelKey: 'admin.operators.gt' },
  { value: 'gte', labelKey: 'admin.operators.gte' },
  { value: 'lt', labelKey: 'admin.operators.lt' },
  { value: 'lte', labelKey: 'admin.operators.lte' },
  { value: 'eq', labelKey: 'admin.operators.eq' },
  { value: 'ne', labelKey: 'admin.operators.ne' },
] as const satisfies readonly { value: ComparisonOperator; labelKey: string }[];

/** How a condition preview writes each operator; notation, so not translated. */
export const OPERATOR_SYMBOLS: Record<ComparisonOperator, string> = {
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
  eq: '=',
  ne: '!=',
};

// Output config
interface OutputConfig {
  /** Sensor types whose value at the event's moment is stored with it. */
  sensors?: SensorType[];
}

// Form data type
interface EventTypeDisplayForm {
  showOnMap: boolean;
  showInUnitList: boolean;
  color: string | null;
  icon: string | null;
  priority: number;
  holdMinutes: number;
}

export interface EventTypeFormData {
  domain: EventDomain;
  name: string;
  slug: string;
  description?: string;
  triggerType: TriggerType;
  triggerConfig: Record<string, unknown>;
  outputConfig: OutputConfig;
  severity: Severity;
  isActive: boolean;
  stateMode: 'STATEFUL' | 'POINT' | null;
  display: EventTypeDisplayForm;
}
