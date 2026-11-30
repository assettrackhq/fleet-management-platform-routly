import type { EventDomain, Prisma, Severity } from '@prisma/client';
import { isCalculatorOwnedSlug } from '@routly/shared';

/**
 * How a configured eco-driving event type scores as a violation.
 *
 * A calculator's `scoring` block states tiers and weights; an event type has
 * only a severity, so that is what the weight follows: a critical event costs
 * five times a low one. The tier is the severity's place in the order, so the
 * tier filter and the rankings read the row as they read a calculator's.
 */
const SEVERITIES: readonly Severity[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const WEIGHT: Record<Severity, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 5 };

interface ViolationMetrics {
  tier: number;
  weight: number;
  /** One occurrence: a configured type counts events, not a measured amount. */
  value: number;
}

function violationMetrics(severity: Severity): ViolationMetrics {
  return { tier: SEVERITIES.indexOf(severity) + 1, weight: WEIGHT[severity], value: 1 };
}

/**
 * The metrics a configured type stamps on the interval it writes, or none when
 * it is not an eco-driving violation. A type a calculator owns is scored by
 * that calculator's own `scoring` block, not here.
 */
export function violationMetricsOf(config: {
  domain: EventDomain;
  slug: string;
  severity: Severity;
}): Prisma.InputJsonObject | undefined {
  if (config.domain !== 'ECO_DRIVING' || isCalculatorOwnedSlug(config.slug)) return undefined;
  return { ...violationMetrics(config.severity) };
}
