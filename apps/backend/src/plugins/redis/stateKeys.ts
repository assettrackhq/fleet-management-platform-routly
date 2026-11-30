export const stateKey = (calculatorName: string, deviceKey: number | string) =>
  `state:${calculatorName}:${deviceKey}`;
