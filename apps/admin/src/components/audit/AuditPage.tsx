import {
  Button,
  Card,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@routly/ui';
import { ScrollText } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/shared';
import { useAudit, useAuditActions } from '@/hooks/useAudit';
import { AuditRow } from './AuditRow';

const ANY = 'any';
const PAGE_SIZE = 50;

/**
 * Who changed what, and when.
 *
 * The audit module declared nineteen actions and wrote them to the structured
 * log; seven were ever emitted and none was stored anywhere a person could
 * query. A customer asking who changed a driver's role last quarter had nowhere
 * to look.
 */
export function AuditPage() {
  const [action, setAction] = useState(ANY);
  const [result, setResult] = useState(ANY);
  const [expanded, setExpanded] = useState<string | null>(null);

  const {
    data: entries = [],
    isLoading,
    error,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useAudit({
    limit: PAGE_SIZE,
    action: action === ANY ? undefined : action,
    result: result === ANY ? undefined : (result as 'success' | 'failure'),
  });
  const { data: actions = [] } = useAuditActions();

  const isFiltered = action !== ANY || result !== ANY;

  return (
    <>
      <PageHeader title="Audit trail" description="Newest first" />

      <div className="flex flex-wrap gap-3">
        <Select value={action} onValueChange={setAction}>
          <SelectTrigger className="w-72" aria-label="Action">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>All actions</SelectItem>
            {actions.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={result} onValueChange={setResult}>
          <SelectTrigger className="w-48" aria-label="Result">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any result</SelectItem>
            <SelectItem value="success">Success</SelectItem>
            <SelectItem value="failure">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState title="Could not load the audit trail" message={error.message} />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title={isFiltered ? 'Nothing found' : 'Nothing recorded yet'}
          description={
            isFiltered
              ? 'Try a wider filter.'
              : 'Actions appear here as soon as somebody changes something.'
          }
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>When</TableHead>
                <TableHead>Who</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>On what</TableHead>
                <TableHead>Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => (
                <AuditRow
                  key={entry.id}
                  entry={entry}
                  isOpen={expanded === entry.id}
                  onToggle={() =>
                    setExpanded((current) => (current === entry.id ? null : entry.id))
                  }
                />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {hasNextPage ? (
        <div className="flex justify-center">
          <Button variant="outline" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
            {isFetchingNextPage ? 'Loading…' : 'Load more'}
          </Button>
        </div>
      ) : null}
    </>
  );
}
