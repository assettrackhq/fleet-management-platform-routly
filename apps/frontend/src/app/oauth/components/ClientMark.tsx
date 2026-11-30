import { useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * An OAuth client's logo, or its initial when it has none or the image fails.
 *
 * The logo comes from the client's own metadata document, so it may be
 * missing, slow or broken; the fallback keeps the row the same shape either way.
 */

interface ClientMarkProps {
  name: string;
  icon?: string | null;
  className?: string;
}

export function ClientMark({ name, icon, className }: ClientMarkProps) {
  const [failed, setFailed] = useState(false);
  const base = cn(
    'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted',
    className
  );

  if (icon && !failed && icon.startsWith('https://')) {
    return (
      <span className={base}>
        <img
          src={icon}
          alt=""
          className="size-full object-contain"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span className={cn(base, 'text-sm font-semibold text-muted-foreground')} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}
