/** Tracker presets — the devices a customer can pick when registering a unit. */

export const trackerPresets = [
  {
    type: 'teltonika_fmb920',
    name: 'Teltonika FMB920',
    description: 'Compact GNSS/GSM tracker',
    models: ['FMB920', 'FMB910'],
    sensors: {
      speed: { source: 'position.speed', unit: 'km/h' },
      mileage: { source: 'can.vehicle.mileage', unit: 'km' },
      fuel: { source: 'can.fuel.level', type: 'percent' },
      ignition: { source: 'din1' },
      externalVoltage: { source: 'external.powersource.voltage', unit: 'V' },
      batteryVoltage: { source: 'battery.voltage', unit: 'V' },
    },
  },
  {
    type: 'queclink_gv350',
    name: 'Queclink GV350M',
    description: 'AI dashcam + tracker',
    models: ['GV350M', 'GV350CEU'],
    sensors: {
      speed: { source: 'gps.speed', unit: 'km/h' },
      mileage: { source: 'odometer', unit: 'km' },
      fuel: { source: 'fuel.percentage', type: 'percent' },
      ignition: { source: 'ignition' },
      externalVoltage: { source: 'power.voltage', unit: 'V' },
      batteryVoltage: { source: 'backup.battery', unit: 'V' },
    },
  },
  {
    type: 'flespi_generic',
    name: 'Flespi generic',
    description: 'Vendor-neutral Flespi mapping',
    models: ['*'],
    sensors: {
      speed: { source: 'position.speed', unit: 'km/h' },
      mileage: { source: 'ti_vehicle_mileage', unit: 'km' },
      fuel: { source: 'ti_fuel_level', type: 'percent' },
      ignition: { source: 'ti_ignition_status' },
      externalVoltage: null,
      batteryVoltage: { source: 'ti_vehicle_battery', unit: 'V' },
    },
  },
];
