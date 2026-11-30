/** Commands — the one thing Routly sends to a tracker instead of receiving. */
export const enCommands = {
  commands: {
    title: 'Send a command',
    history: 'Commands sent',
    noHistory: 'Nothing has been sent to this tracker yet.',
    acceptedHint:
      'The status follows the device: “Accepted” means the gateway queued the command; it turns “Executed” once the tracker confirms, or “Expired” if it never connects within the time you set.',
    notConfigured: 'Commands are not configured for the {{provider}} gateway.',
    noProvider: 'This vehicle is not bound to a telemetry gateway.',
    configureHint: 'docs/deployment.md lists the credentials each gateway needs.',
    adminOnly: 'Administrators only',
    send: 'Send',
    sent: 'Handed to the gateway',
    failed: 'Could not send the command',
    customPlaceholder: 'setdigout 1',

    types: {
      ENGINE_STOP: 'Stop the engine',
      ENGINE_RESUME: 'Allow starting',
      OUTPUT_ON: 'Output on',
      OUTPUT_OFF: 'Output off',
      REQUEST_POSITION: 'Request a position',
      REBOOT: 'Reboot the tracker',
      CUSTOM: 'Custom command',
    },

    status: {
      PENDING: 'Queued',
      SENT: 'Accepted — waiting for the device',
      EXECUTED: 'Executed',
      FAILED: 'Refused',
      EXPIRED: 'Expired',
      CANCELLED: 'Cancelled',
    },

    templates: 'Saved commands',
    templateSaved: 'Template saved',
    saveAsTemplate: 'Save as template',
    templateName: 'Template name',
    deleteTemplate: 'Delete template {{name}}',
    deleteTemplateTitle: 'Delete template',
    cancel: 'Cancel',
    cancelled: 'Command withdrawn',
    expiresAt: 'Held until {{time}}',
    ttl: 'Keep trying for',
    ttlOptions: { 3600: '1 hour', 86400: '24 hours', 604800: '7 days' },

    confirmTitle: 'Confirm the command',
    confirm: {
      ENGINE_STOP:
        'The engine will be stopped. The command is refused if the vehicle is moving faster than 5 km/h.',
      REBOOT: 'The tracker restarts and is off the air for about a minute.',
    },
  },
} as const;
