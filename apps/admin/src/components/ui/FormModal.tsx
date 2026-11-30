import { Button, cn, ModalShell } from '@routly/ui';
import { Loader2, X } from 'lucide-react';
import { type FormEvent, type ReactNode, useId } from 'react';

interface FormModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** One paragraph under the title saying what the form does. */
  description?: string;
  onSubmit: (event: FormEvent) => void;
  submitLabel: string;
  /** A submit is in flight: the buttons, the scrim and Escape are held. */
  isPending?: boolean;
  /** Holds the submit button for a reason the dialog does not know, such as an invalid field. */
  submitDisabled?: boolean;
  /** Width and height of the card; the body scrolls when the height is capped. */
  className?: string;
  children: ReactNode;
}

/**
 * The console's form dialog: `ModalShell`'s frame with the header, body and
 * footer every one of its forms draws the same way, so a dialog is its fields
 * and its handler rather than a copy of the chrome around them.
 */
export function FormModal({
  open,
  onClose,
  title,
  description,
  onSubmit,
  submitLabel,
  isPending = false,
  submitDisabled = false,
  className,
  children,
}: FormModalProps) {
  const titleId = useId();

  if (!open) return null;

  return (
    <ModalShell
      onClose={onClose}
      isBusy={isPending}
      labelledBy={titleId}
      className={cn('max-h-[90vh]', className)}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
        <h2 id={titleId} className="text-lg font-semibold text-foreground">
          {title}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          disabled={isPending}
          aria-label="Close"
          data-modal-close
        >
          <X className="size-5 text-muted-foreground" />
        </Button>
      </div>

      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
          {children}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-border px-6 py-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending || submitDisabled}>
            {isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {submitLabel}
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}
