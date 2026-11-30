import { Badge } from '@routly/ui';
import { formatDistanceToNow } from 'date-fns';
import type { PartnerDetail } from '@/lib/types';

/** What is known about the stored token: its hint and the result of the last check. */
export function CredentialStatus({ partner }: { partner: PartnerDetail }) {
  if (partner.credential) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 p-3">
        <code className="text-sm">{partner.credential.hint}</code>
        <Badge variant={partner.credential.lastCheckOk === false ? 'destructive' : 'success'}>
          {partner.credential.lastCheckOk === false ? 'Failing' : 'Stored'}
        </Badge>
        {partner.credential.lastCheckedAt && (
          <span className="text-sm text-muted-foreground">
            checked{' '}
            {formatDistanceToNow(new Date(partner.credential.lastCheckedAt), {
              addSuffix: true,
            })}
          </span>
        )}
        {partner.credential.lastCheckError && (
          <p className="w-full text-sm text-error">{partner.credential.lastCheckError}</p>
        )}
      </div>
    );
  }

  return (
    <p className="text-sm text-muted-foreground">
      {partner.parentId
        ? 'No token of its own; it uses the one above it in the chain.'
        : 'No token stored yet, so this partner has no pool.'}
    </p>
  );
}
