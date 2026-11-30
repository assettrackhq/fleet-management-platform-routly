import { Badge, Button, TableCell, TableRow } from '@routly/ui';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Fragment } from 'react';
import type { AuditEntry } from '@/lib/types';

export function AuditRow({
  entry,
  isOpen,
  onToggle,
}: {
  entry: AuditEntry;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const hasChanges = Boolean(entry.changes?.before || entry.changes?.after);

  return (
    <Fragment>
      <TableRow>
        <TableCell>
          {hasChanges ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onToggle}
              aria-expanded={isOpen}
              aria-label={isOpen ? 'Hide changes' : 'Show changes'}
            >
              {isOpen ? <ChevronDown /> : <ChevronRight />}
            </Button>
          ) : null}
        </TableCell>
        <TableCell className="whitespace-nowrap text-sm text-muted-foreground tabular-nums">
          {new Date(entry.createdAt).toLocaleString()}
        </TableCell>
        <TableCell className="text-sm">
          <div className="text-foreground">{entry.actorEmail ?? 'not identified'}</div>
          <ActorVia entry={entry} />
          {entry.actorIp ? (
            <div className="text-xs text-muted-foreground tabular-nums">{entry.actorIp}</div>
          ) : null}
        </TableCell>
        <TableCell>
          <code className="text-xs text-foreground">{entry.action}</code>
        </TableCell>
        <TableCell className="text-sm text-muted-foreground">
          {entry.targetName ?? entry.targetId ?? '—'}
          {entry.targetType ? (
            <span className="ml-1 text-xs opacity-70">({entry.targetType})</span>
          ) : null}
        </TableCell>
        <TableCell>
          <Badge variant={entry.result === 'success' ? 'success' : 'destructive'}>
            {entry.result === 'success' ? 'Success' : 'Failed'}
          </Badge>
          {entry.reason ? (
            <div className="mt-1 text-xs text-muted-foreground">{entry.reason}</div>
          ) : null}
        </TableCell>
      </TableRow>

      {isOpen && hasChanges ? (
        <TableRow>
          <TableCell colSpan={6} className="bg-secondary/40">
            {/*
              Rendered as JSON on purpose: the shapes differ per action, and a
              pretty renderer per action is how the honest record starts
              disagreeing with what is displayed.
            */}
            <div className="grid gap-4 md:grid-cols-2">
              <ChangeBlock label="Before" value={entry.changes?.before} />
              <ChangeBlock label="After" value={entry.changes?.after} />
            </div>
          </TableCell>
        </TableRow>
      ) : null}
    </Fragment>
  );
}

/** Whether the person acted through a credential, and which one. */
function ActorVia({ entry }: { entry: AuditEntry }) {
  if (entry.actorType === 'API_KEY') {
    const key = entry.apiKey;
    return (
      <div className="text-xs text-muted-foreground">
        via API key{' '}
        {key ? (
          <>
            {key.name} <code className="text-xs">{key.prefix}…</code>
          </>
        ) : (
          <code className="text-xs">{entry.apiKeyId ?? 'unknown'}</code>
        )}
      </div>
    );
  }
  if (entry.actorType === 'OAUTH_CLIENT') {
    return (
      <div className="text-xs text-muted-foreground">
        via OAuth client <code className="text-xs">{entry.oauthClientId ?? 'unknown'}</code>
      </div>
    );
  }
  return null;
}

function ChangeBlock({ label, value }: { label: string; value?: Record<string, unknown> }) {
  if (!value) return null;
  return (
    <div>
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <pre className="overflow-x-auto rounded-md border border-border bg-background p-2 text-xs text-foreground">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}
