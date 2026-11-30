import { Badge } from '@routly/ui';
import { ShieldCheck } from 'lucide-react';

export function AmbientBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-x-0 top-0 h-64 bg-linear-to-b from-secondary to-transparent" />
      <div className="absolute -left-24 top-14 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
      <div className="absolute right-0 top-1/3 h-80 w-80 rounded-full bg-accent/10 blur-3xl" />
    </div>
  );
}

/** The card's heading: the console badge, the title and the one-line purpose. */
export function LoginCardHeader() {
  return (
    <div className="space-y-5 border-b border-border px-6 py-6 sm:px-8">
      <Badge variant="accent">
        <ShieldCheck />
        Admin console
      </Badge>
      <div className="space-y-2">
        <h2 className="text-3xl font-semibold tracking-tight text-foreground text-balance">
          Routly Admin
        </h2>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          Accounts, organizations and the health of everything behind the product.
        </p>
      </div>
    </div>
  );
}
