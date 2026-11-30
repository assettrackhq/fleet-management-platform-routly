import type { ExpressionTriggerConfig } from '@routly/shared';
import type { NormalizedMessage } from '../../../types/index.js';
import { type CompiledExpression, compile, type Value } from '../../expressions/index.js';
import type { TriggerEvaluationResult } from '../types.js';
import { getParameterValue } from './utils.js';

/**
 * Evaluates an event type's expression trigger.
 *
 * A single regex — `variable operator number` — that answers "not triggered"
 * to anything else would give an operator who writes `speed > 90 && ignition`
 * a rule that saves, looks configured, and silently never fires.
 *
 * `config.variables` maps the names the expression uses to the telemetry
 * fields they read. When it is given, a name outside it resolves to null, so
 * an expression cannot quietly widen its own inputs after review; when it is
 * not, every name reads the field of that name. Sensors written as `$speed`
 * are read the same way.
 */
const cache = new Map<string, CompiledExpression | null>();

function compileCached(source: string): CompiledExpression | null {
  const cached = cache.get(source);
  if (cached !== undefined) return cached;

  try {
    const compiled = compile(source, 'selector');
    cache.set(source, compiled);
    return compiled;
  } catch {
    // A malformed expression is a configuration mistake, not a message
    // problem: remember the failure so a bad rule costs one parse rather than
    // one per message, and let the trigger stay quiet.
    cache.set(source, null);
    return null;
  }
}

export function evaluateExpression(
  message: NormalizedMessage,
  config: ExpressionTriggerConfig
): TriggerEvaluationResult {
  const compiled = compileCached(config.expression);
  if (!compiled) return { triggered: false };

  const variables = config.variables ?? {};
  const declared = Object.keys(variables).length > 0;
  const read: Record<string, Value> = {};

  const lookup = (name: string): Value => {
    const field = declared ? variables[name] : name;
    if (field === undefined) return null;
    const value = getParameterValue(message, field);
    read[name] = value;
    return value;
  };

  try {
    const triggered = compiled.test({ sensor: lookup, parameter: lookup });
    return {
      triggered,
      data: triggered ? { expression: config.expression, vars: read } : undefined,
    };
  } catch {
    return { triggered: false };
  }
}
