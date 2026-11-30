// NOTE: kept hand-written — the SDK types `changes` as `unknown` and `result`
// as `string`, while AuditPage reads `entry.changes.before/after`.
export interface AuditEntry {
  id: string;
  organizationId: string | null;
  action: string;
  actorId: string | null;
  /** Whether the person acted themselves or through a credential they issued. */
  actorType: 'USER' | 'API_KEY' | 'OAUTH_CLIENT';
  apiKeyId: string | null;
  oauthClientId: string | null;
  /** The key behind an API_KEY row; null when it is gone or the row is not one. */
  apiKey: { id: string; name: string; prefix: string } | null;
  actorEmail: string | null;
  actorIp: string | null;
  targetType: string | null;
  targetId: string | null;
  targetName: string | null;
  changes: { before?: Record<string, unknown>; after?: Record<string, unknown> } | null;
  result: 'success' | 'failure';
  reason: string | null;
  createdAt: string;
}

// NOTE: kept hand-written — tied to the hand-written `AuditEntry` above.
export interface AuditResponse {
  data: AuditEntry[];
  /** Pass as `cursor` for the next page; null on the last. */
  nextCursor: string | null;
}
