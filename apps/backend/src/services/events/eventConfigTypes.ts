import type { EventDomain, Severity, TriggerType } from '@prisma/client';
import type { DisplayConfig, StateMode } from '@routly/shared';

export interface EventTypeWithConfig {
  id: string;
  slug: string;
  name: string;
  /** Null for a system type, which every organisation sees. */
  organizationId: string | null;
  domain: EventDomain;
  triggerType: TriggerType;
  triggerConfig: Record<string, unknown>;
  outputConfig: Record<string, unknown>;
  severity: Severity;
  isActive: boolean;
  isSystem: boolean;
  stateMode: StateMode;
  display: DisplayConfig;
}

export interface MergedEventConfig extends EventTypeWithConfig {
  isEnabled: boolean;
  effectiveTriggerConfig: Record<string, unknown>;
}
