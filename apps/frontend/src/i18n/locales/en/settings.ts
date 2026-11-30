import type { RuSettings } from '../ru/settings.js';
import { enAlertNames } from './alertNames.js';

/**
 * English strings for the settings sections, typed against the Russian file so
 * a key added there and missing here fails type-check.
 */
export const enSettings: RuSettings = {
  analysisSettings: {
    page: {
      title: 'Settings',
      description: 'Preferences for this account and organisation',
      appearance: 'Appearance',
      notifications: 'Notifications',
      statusThresholds: 'Status thresholds',
      fuelMonitoring: 'Fuel monitoring',
      reportBranding: 'Report branding',
    },

    tabs: {
      alerts: 'Alerts',
      trips: 'Trip detection',
      scoring: 'Driver scoring',
    },

    common: {
      save: 'Save',
      restoreDefaults: 'Restore defaults',
      reset: 'Reset',
      customised: 'Customised',
      saved: 'Settings saved',
      saveFailed: 'Could not save these settings',
      matchesDefaults: 'Matching the shipped defaults.',
      differsFromDefaults_one: '{{count}} setting differs from the defaults.',
      differsFromDefaults_few: '{{count}} settings differ from the defaults.',
      differsFromDefaults_many: '{{count}} settings differ from the defaults.',
      differsFromDefaults_other: '{{count}} settings differ from the defaults.',
    },

    alerts: {
      title: 'Alerts',
      description:
        'Applies to every vehicle in the organisation. A vehicle with its own override keeps it.',
      customisedCount: '{{count}} of {{total}} changed from the defaults.',
      search: 'Search alerts',
      enable: 'Enable {{name}}',
      none: 'No alert types are configured for this deployment yet.',
      noMatches: 'No alerts match that search.',
      savedToast: 'Alert settings saved',
      saveFailed: 'Could not save the alert settings',
    },

    trip: {
      title: 'Trip detection',
      description:
        'When a journey starts and ends. Distance, fuel economy and every report are derived from these, so a change here changes what the rest of the product reports.',
    },

    scoring: {
      title: 'Driver scoring',
      description: 'What each behaviour is worth, and where good stops and poor begins.',
      weights: 'Weights',
      weightsHint:
        'Must add up to 100%. When a vehicle reports no engine speed, the over-revving share is spread across the rest.',
      weightsTotal: 'Total: {{total}}%',
      weightsInvalid: ' — must be 100% before this can be saved',
      goodBound: 'Perfect score at or below',
      poorBound: 'Zero at or above',
      fuel: 'Fuel',
      idling: 'Idling',
      harsh: 'Harsh events',
      speeding: 'Speeding',
      rpm: 'Over-revving',
      idlingHint:
        'Share of the trip spent stationary with the engine running. A refrigerated fleet idles by design.',
      speedingHint: 'Average speed over the limit across the whole trip.',
      harshHint:
        'Acceleration, braking and cornering per 100 km. Raise it for a fleet working off-road.',
      rpmHint:
        'Share of samples above {{rpm}} rpm. Only scored for vehicles that report engine speed.',
    },

    units: {
      min: 'min',
      sec: 'sec',
      kmh: 'km/h',
      km: 'km',
      percent: '%',
      per100km: '/100km',
      ms2: 'm/s²',
      liters: 'L',
      litersPerSec: 'L/s',
      celsius: '°C',
      rpm: 'rpm',
    },

    alertNames: enAlertNames,

    triggerFields: {
      value: 'Value',
      min: 'Minimum',
      max: 'Maximum',
      inRange: 'Inside the range',
      minDuration: 'Minimum duration (s)',
      maxDuration: 'Maximum duration (s)',
      minChange: 'Minimum change',
      maxInterval: 'Maximum interval (s)',
      minDwell: 'Minimum dwell (s)',
      inputNumber: 'Digital input bit',
    },
  },

  settings: {
    modules: {
      tab: 'Modules',
      title: 'Fleet modules',
      hint: 'A module switched off disappears from the menu for everyone. The data stays — it comes back intact.',
      saved: 'Modules saved',
    },
    appearance: {
      themeTitle: 'Application theme',
      themeResolved: 'Current resolved theme: {{theme}}',
      themeLight: 'Light',
      themeLightHint: 'Use the light interface.',
      themeDark: 'Dark',
      themeDarkHint: 'Use the dark interface.',
      themeSystem: 'System',
      themeSystemHint: 'Follow your OS theme.',
      colourTitle: 'Colour',
      colourHint:
        'Changes the brand colour only. Green for go and red for danger stay where they are in every palette.',
      mapTitle: 'Map style',
      mapHint: 'Stored in your profile and used by all map views.',
      mapAuto: 'Auto (follows theme)',
      mapLight: 'Light map',
      mapDark: 'Dark map',
      mapSatellite: 'Satellite imagery',
      mapUpdated: 'Map style updated',
      mapFailed: 'Failed to update map style',
      loadFailed: 'Failed to load appearance settings.',
      retry: 'Retry',
    },

    palettes: {
      default: 'Routly blue',
      defaultHint: 'The product’s own colours',
      ocean: 'Ocean',
      oceanHint: 'Cool blue',
      indigo: 'Indigo',
      indigoHint: 'Violet, a little softer',
      amber: 'Amber',
      amberHint: 'Warm and high-contrast',
      crimson: 'Crimson',
      crimsonHint: 'Red brand, semantic red untouched',
      slate: 'Slate',
      slateHint: 'Quiet neutral',
    },

    notifications: {
      title: 'In-app notifications',
      description: 'Choose which events trigger notifications in the app',
      updated: 'Notification preference updated',
      failed: 'Failed to update preferences',
      speeding: 'Speeding',
      speedingHint: 'When a vehicle exceeds the speed limit',
      harsh: 'Harsh driving',
      harshHint: 'Harsh braking, acceleration and cornering',
      idle: 'Idling',
      idleHint: 'Extended engine idle time',
      geofence: 'Geofences',
      geofenceHint: 'Entering and leaving a zone',
      trip: 'Trip completed',
      tripHint: 'When a trip ends',
      maintenance: 'Maintenance due',
      maintenanceHint: 'Service reminders',
      fuel: 'Fuel',
      fuelHint: 'Fuel drain and low fuel level',
    },

    status: {
      title: 'Status settings',
      description: 'How long a vehicle can be silent before it is marked offline.',
      threshold: 'Offline threshold (minutes)',
      default: 'Default: {{minutes}} minutes.',
      invalid: 'Enter a valid number of minutes',
      outOfRange: 'Value must be between {{min}} and {{max}} minutes',
      updated: 'Status settings updated',
      failed: 'Failed to update status settings',
    },

    fuel: {
      title: 'Fuel',
      description: 'Default fuel pricing used for cost estimates.',
      price: 'Price per litre',
      currency: 'Currency',
      default: 'Default: {{value}}',
      invalidPrice: 'Enter a valid price per litre',
      invalidCurrency: 'Enter a currency code',
      updated: 'Fuel settings updated',
      failed: 'Failed to update fuel settings',
    },

    branding: {
      namePlaceholder: 'ACME Fleet Services',
      emailPlaceholder: 'info@example.com',
      addressPlaceholder: '123 Main St, City',
      title: 'Report branding',
      description: 'How exported PDF reports look.',
      companyName: 'Company name',
      companyEmail: 'Company email',
      companyAddress: 'Company address',
      companyPhone: 'Company phone',
      primaryColor: 'Primary colour',
      secondaryColor: 'Secondary colour',
      footerText: 'Footer text',
      footerPlaceholder: 'Confidential — for internal use only',
      showPageNumbers: 'Show page numbers',
      showGeneratedDate: 'Show generated date',
      save: 'Save changes',
      updated: 'Branding settings updated',
      failed: 'Failed to update branding settings',
      logo: 'Company logo',
      logoAlt: 'Company logo',
      upload: 'Upload',
      delete: 'Delete',
      logoHint: 'PNG or JPEG. Max 500KB.',
      logoBadType: 'Invalid file type. Use PNG or JPEG.',
      logoTooLarge: 'File too large. Maximum size is 500KB.',
      logoUploaded: 'Logo uploaded',
      logoUploadFailed: 'Failed to upload logo',
      logoDeleted: 'Logo deleted',
      deleteLogoTitle: 'Delete logo',
      deleteLogoMessage: 'The organisation logo will be removed everywhere it is shown.',
      logoDeleteFailed: 'Failed to delete logo',
    },

    common: {
      save: 'Save',
    },
  },
};
