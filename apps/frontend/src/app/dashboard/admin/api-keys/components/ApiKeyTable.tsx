import { Ban, KeyRound, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/app/dashboard/components';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import type { ApiKeyView } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { cn } from '@/lib/utils';

interface ApiKeyTableProps {
  keys: ApiKeyView[];
  isLoading?: boolean;
  /** The list did not load: say so, rather than "no keys yet". */
  hasFailed: boolean;
  onRetry: () => void;
  revokingId?: string | null;
  onRevoke: (key: ApiKeyView) => void;
}

/** Live, aged out, or revoked — the three states worth telling apart. */
function standing(key: ApiKeyView): 'revoked' | 'expired' | 'live' {
  if (key.revokedAt) return 'revoked';
  if (key.expiresAt && new Date(key.expiresAt).getTime() <= Date.now()) return 'expired';
  return 'live';
}

export function ApiKeyTable({
  keys,
  isLoading,
  hasFailed,
  onRetry,
  revokingId,
  onRevoke,
}: ApiKeyTableProps) {
  const { t } = useTranslation();

  if (hasFailed) {
    return (
      <Card className="gap-0">
        <ListError onRetry={onRetry} />
      </Card>
    );
  }

  if (!isLoading && keys.length === 0) {
    return (
      <Card className="gap-0">
        <EmptyState icon={KeyRound} title={t('apiKeys.empty')} />
      </Card>
    );
  }

  const when = (value: string | null) =>
    value ? formatDateTime(new Date(value), DATETIME_SECONDS) : '—';

  return (
    <Card className="gap-0 overflow-hidden md:flex md:min-h-0 md:flex-1">
      <Table stickyHeader stackBelow="lg" containerClassName="md:min-h-0 md:flex-1">
        <TableHeader>
          <TableRow className="border-b border-border bg-muted/50">
            <TableHead>{t('common.name')}</TableHead>
            <TableHead>{t('apiKeys.key')}</TableHead>
            <TableHead>{t('apiKeys.role')}</TableHead>
            <TableHead>{t('apiKeys.scopesLabel')}</TableHead>
            <TableHead>{t('apiKeys.lastUsed')}</TableHead>
            <TableHead>{t('apiKeys.expires')}</TableHead>
            <TableHead>{t('apiKeys.issuedBy')}</TableHead>
            <TableHead className="text-right">{t('common.actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {keys.map((key) => {
            const state = standing(key);
            return (
              <TableRow key={key.id} className={cn(state !== 'live' && 'opacity-60')}>
                <TableCell className="font-medium">{key.name}</TableCell>
                <TableCell>
                  {/* The stored fragment, not the secret — there is no way back
                      to the secret from here or from the database. */}
                  <code className="font-mono text-xs text-muted-foreground">{key.prefix}…</code>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">{key.role}</Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {key.scopes.map((scope) => (
                      <Badge
                        key={scope}
                        variant={scope === 'commands:control' ? 'warning' : 'secondary'}
                      >
                        {scope}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground text-xs">
                  {key.lastUsedAt ? when(key.lastUsedAt) : t('apiKeys.neverUsed')}
                </TableCell>
                <TableCell className="text-xs">
                  {state === 'revoked' ? (
                    <span className="text-error">{t('apiKeys.revoked')}</span>
                  ) : state === 'expired' ? (
                    <span className="text-warning">{t('apiKeys.expired')}</span>
                  ) : (
                    <span className="text-muted-foreground">{when(key.expiresAt)}</span>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground text-xs">
                  {key.createdByName ?? key.createdByEmail}
                </TableCell>
                <TableCell className="text-right">
                  {state !== 'revoked' && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onRevoke(key)}
                      disabled={revokingId === key.id}
                      aria-label={t('apiKeys.revoke')}
                    >
                      {revokingId === key.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Ban className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
