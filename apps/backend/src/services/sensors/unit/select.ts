/**
 * The columns the resolver reads, for a `select` of a vehicle's sensors next
 * to whatever else a query already loads — ingest's device index, the
 * mapping cache, the live-sensor routes. Order does not matter to the
 * compiler: a channel is the unique index 1 of its type, a definition its
 * unique name.
 */
export const SENSOR_ROW_SELECT = {
  id: true,
  type: true,
  name: true,
  index: true,
  parameter: true,
  unit: true,
  calculationTable: true,
  lowerBound: true,
  upperBound: true,
  minValue: true,
  maxValue: true,
  validatorId: true,
  config: true,
} as const;
