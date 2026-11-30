/** API keys — credentials for machines rather than for people. */
export const enApiKeys = {
  apiKeys: {
    title: 'API keys',
    subtitle: 'Credentials for scripts, integrations and outside systems',
    empty: 'No keys yet. Issue one to connect an outside system.',
    key: 'Key',
    role: 'Role',
    roleHint: 'A key cannot be given a role above your own.',
    roles: {
      USER: 'Read and everyday actions',
      MANAGER: 'Manage the fleet',
      ADMIN: 'Full access to the organisation',
    },
    scopesLabel: 'Scopes',
    scopesHint: 'What this key may do, on top of its role. Grant only what the integration needs.',
    scopeNeedsRole: 'Needs a {{role}} key',
    scopeDangerous: 'Can stop a vehicle',
    scopes: {
      read: {
        label: 'Read',
        description: 'View vehicles, trips, reports and everything else the role can see.',
      },
      write: {
        label: 'Write',
        description: 'Create, change and delete: geofences, drivers, trips and the like.',
      },
      commands: {
        label: 'Commands',
        description: 'Send everyday commands to trackers, such as asking for a position.',
      },
      commandsControl: {
        label: 'Vehicle control',
        description:
          'Engine cut-off, digital outputs, tracker reboot and raw device text. Every request must carry an Idempotency-Key.',
      },
      admin: {
        label: 'Administration',
        description:
          'Organisation settings, users, webhooks and other admin endpoints, plus device changes and recalculations.',
      },
    },
    lastUsed: 'Last used',
    neverUsed: 'Never used',
    expires: 'Expires',
    expiryHint: 'Leave empty and it stays valid until somebody revokes it.',
    expired: 'Expired',
    issuedBy: 'Issued by',
    newKey: 'New key',
    newKeyHint: 'The secret is shown once. It cannot be recovered afterwards.',
    namePlaceholder: 'For example: nightly export to the ERP',
    create: 'Issue key',
    created: 'Key issued',
    createFailed: 'Could not issue the key',
    tokenTitle: 'API key',
    tokenWarning: 'Copy it now. It will not be shown again — the server keeps only a digest of it.',
    copyToken: 'Copy the key',
    revoke: 'Revoke',
    revoked: 'Revoked',
    revokeTitle: 'Revoke key',
    revokeMessage:
      'Revoke "{{name}}"? Anything using it stops working immediately. This cannot be undone.',
    revokeFailed: 'Could not revoke the key',
  },
} as const;
