import type { EventDomain, Severity, TriggerType } from '@prisma/client';
import type { DisplayConfig, StateMode } from '@routly/shared';
import type { UnitSensors } from './evaluators/utils.js';

// ============================================
// Event Type Configuration
// ============================================

interface EventTypeConfig {
  id: string;
  slug: string;
  name: string;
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

export interface MergedEventConfig extends EventTypeConfig {
  isEnabled: boolean;
  effectiveTriggerConfig: Record<string, unknown>;
}

// ============================================
// Trigger Evaluation Types
// ============================================

export interface TriggerEvaluationResult {
  triggered: boolean;
  data?: Record<string, unknown>;
}

// ============================================
// Stateful evaluator context
// ============================================

import type { GeofenceData } from 'fleet-telematics-analytics';

/**
 * Per-device, per-event-type persisted state for the DurationEvaluator.
 * `since` is the ISO timestamp the condition became continuously true (null when false),
 * `fired` marks that the current active period has already produced an event.
 */
export interface DurationState {
  since: string | null;
  fired: boolean;
}

/**
 * Per-device, per-event-type persisted state for the GeofenceEvaluator.
 * `inside` tracks whether the vehicle is currently inside the geofence,
 * `since` is the ISO timestamp it entered the current side, and `firedFor`
 * marks the side period (by its `since`) that has already produced an event,
 * so each entry/exit fires at most once.
 */
export interface GeofenceState {
  inside: boolean;
  since: string | null;
  firedFor?: string | null;
  /** Set once an unresolved-geofence warning has been logged (suppresses hot-path log spam). */
  warnedMissing?: boolean;
}

/**
 * Mutable in-memory context threaded into stateful evaluators while iterating
 * a batch of messages. State is prefetched once and persisted once (no per-message Redis I/O).
 */
export interface StatefulEvaluatorContext {
  /** Mutable duration state for (vehicleId, eventTypeId) — keyed in-memory by the caller. */
  durationState?: DurationState;
  /** Mutable geofence state for (vehicleId, eventTypeId) — keyed in-memory by the caller. */
  geofenceState?: GeofenceState;
  /** The unit's sensors by type, for SENSOR_* triggers (#192). */
  sensors?: UnitSensors;
  /** Geofences applicable to this vehicle (prefetched, cached). */
  geofences?: GeofenceData[];
  /** Logger for graceful warnings (e.g. missing geofence). */
  logger?: {
    warn?: (obj: unknown, msg?: string) => void;
    debug?: (obj: unknown, msg?: string) => void;
  };
}

// ============================================
// Generated Event
// ============================================

export interface GeneratedEvent {
  vehicleId: string;
  type: string;
  timestamp: Date;
  endTimestamp?: Date;
  lat?: number;
  lon?: number;
  data: Record<string, unknown>;
}
