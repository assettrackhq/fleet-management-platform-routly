import { Button, PageBody, PageShell } from '@routly/ui';
import { Link } from '@tanstack/react-router';
import type { LucideIcon } from 'lucide-react';
import { AlertCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageHeader, type PageHeaderBack } from '../PageHeader';
import { Spinner } from '../Spinner';
import { StatBand, type StatTileProps } from './StatTile';

/**
 * The shell every detail card sits in: a vehicle, a trip, a geofence, and later
 * an activity.
 *
 * Three pages independently described "the card pattern" and each was building
 * its own — different loading markup, different not-found copy, one rendering
 * its error inside the page frame and one outside it, and two different stat
 * grids. The parts that actually differ between them are the stats and the
 * sections; everything around those is decided here.
 *
 * The async states are props rather than a wrapper component because a card
 * knows things a generic boundary cannot: that a 404 is "no such trip" and not
 * a failure, and that a refetch belongs in the header rather than in the error.
 */
interface EntityCardBaseProps {
  title: string;
  /** The glyph beside the title, when the route's own rail entry has none. */
  icon?: LucideIcon;
  description?: ReactNode;
  actions?: ReactNode;
  /** The figures under the header. Omit for a card that has none. */
  stats?: StatTileProps[];
  /** Reaches the stats row, e.g. a `--band-min` that keeps four figures from wrapping 3 + 1. */
  statsClassName?: string;
  children: ReactNode;

  isLoading?: boolean;
  loadingLabel?: string;
  error?: { message: string } | null;
  errorTitle?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** The request succeeded and the thing does not exist — not the same as an error. */
  isMissing?: boolean;
  missingLabel?: string;
  /** Where "go back" points from an error or a missing record. */
  fallbackTo?: string;
  fallbackLabel?: string;
}

/** The back arrow, with its label whenever there is one. Every card is reached from a list. */
type EntityCardProps = EntityCardBaseProps & PageHeaderBack;

function CentredState({ children }: { children: ReactNode }) {
  return (
    <PageShell>
      <PageBody className="flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-center">{children}</div>
      </PageBody>
    </PageShell>
  );
}

export function EntityCard({
  title,
  icon,
  description,
  actions,
  stats,
  statsClassName,
  children,
  isLoading,
  loadingLabel,
  error,
  errorTitle,
  onRetry,
  retryLabel,
  isMissing,
  missingLabel,
  fallbackTo,
  fallbackLabel,
  ...back
}: EntityCardProps) {
  if (isLoading) {
    return (
      <CentredState>
        <Spinner label={loadingLabel} />
      </CentredState>
    );
  }

  if (error) {
    return (
      <CentredState>
        <AlertCircle className="h-12 w-12 text-error" />
        <div>
          <h2 className="mb-2 text-lg font-semibold text-foreground">{errorTitle ?? title}</h2>
          <p className="text-muted-foreground">{error.message}</p>
        </div>
        <div className="flex items-center gap-4">
          {onRetry ? <Button onClick={onRetry}>{retryLabel}</Button> : null}
          {fallbackTo ? (
            <Link to={fallbackTo} className="text-accent hover:underline">
              {fallbackLabel}
            </Link>
          ) : null}
        </div>
      </CentredState>
    );
  }

  if (isMissing) {
    return (
      <CentredState>
        <h2 className="text-lg font-semibold text-foreground">{missingLabel ?? title}</h2>
        {fallbackTo ? (
          <Link to={fallbackTo} className="text-accent hover:underline">
            {fallbackLabel}
          </Link>
        ) : null}
      </CentredState>
    );
  }

  return (
    <PageShell>
      <PageBody>
        <PageHeader
          title={title}
          icon={icon}
          description={description}
          {...back}
          actions={actions}
        />
        {stats?.length ? <StatBand stats={stats} className={statsClassName} /> : null}
        {children}
      </PageBody>
    </PageShell>
  );
}
