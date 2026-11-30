/** OAuth — AI agents and other apps acting on a person's behalf. */
export const enOauth = {
  oauth: {
    consent: {
      title: '{{client}} wants to access Routly',
      subtitle: 'It is asking to act on your behalf.',
      unknownClient: 'An app',
      signedInAs: 'Signed in as {{email}}',
      organisation: 'Organisation',
      actsIn:
        'It will work in {{org}} with your own permissions — never more than your role allows.',
      wants: 'It will be able to',
      allow: 'Allow',
      deny: 'Deny',
      allowing: 'Connecting…',
      denying: 'Cancelling…',
      revokeHint: 'You can disconnect it at any time under Profile → Connected apps.',
      invalidRequest:
        'This connection link is incomplete or has expired. Start again from the app.',
      loadFailed: 'Could not load the app’s details',
      failed: 'Could not complete the request',
      website: 'App website',
      unverifiedName:
        'The name and logo are the app’s own description of itself; Routly has not verified them.',
      identity: 'App identity',
      returnsTo: 'Returns you to',
      scopes: {
        read: {
          label: 'Read',
          description: 'See your fleet: vehicles, positions, trips, events and reports.',
        },
        write: {
          label: 'Write',
          description: 'Create, change and delete geofences, drivers, trips and the like.',
        },
        commands: {
          label: 'Commands',
          description:
            'Send everyday commands to trackers, such as asking for a position. It can never stop an engine.',
        },
        admin: {
          label: 'Administration',
          description: 'Manage users, settings, integrations and devices — if your role allows it.',
        },
        offline_access: {
          label: 'Stay connected',
          description: 'Keep working without asking you to sign in again, until you disconnect it.',
        },
      },
    },
    connectedApps: {
      title: 'Connected apps',
      hint: 'AI agents and other apps you have allowed to act for you.',
      empty: 'No apps connected. When an AI assistant asks to connect to Routly, it appears here.',
      loadFailed: 'Could not load connected apps',
      disconnect: 'Disconnect',
      disconnectLabel: 'Disconnect {{name}}',
      disconnectMessage:
        'The app loses access to your account at once. You can connect it again later.',
      disconnected: 'App disconnected',
      disconnectFailed: 'Could not disconnect the app',
      connectedOn: 'Connected {{when}}',
      unnamed: 'Unnamed app',
    },
  },
};
