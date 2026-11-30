import { AlertTriangle, Loader2, X } from 'lucide-react';
import * as React from 'react';
import { Button } from './Button';
import { ModalShell } from './ModalShell';

/**
 * A yes/no dialog with no opinion about its words.
 *
 * Labels come in as props because a shared package cannot reach either app's
 * translation; the product wraps this and supplies them. `isOpen` / `onClose`
 * follow `ModalShell` and the dialogs already in the product — the shell
 * closes on Escape and the scrim, and holds both while `isPending`.
 */
export interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: React.ReactNode;
  /** A second, quieter paragraph for the consequence the description does not carry. */
  warning?: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  /** The name of the close button, which has no visible text. */
  closeLabel: string;
  /** A submit is in flight: the buttons, the scrim and Escape are held. */
  isPending?: boolean;
  /** Holds the confirm button for a reason the dialog does not know, such as an unticked box. */
  confirmDisabled?: boolean;
  /** `destructive` puts the error tile and a red confirm button on the dialog. */
  variant?: 'default' | 'destructive';
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  warning,
  confirmLabel,
  cancelLabel,
  closeLabel,
  isPending = false,
  confirmDisabled = false,
  variant = 'default',
}: ConfirmModalProps) {
  const titleId = React.useId();

  if (!isOpen) return null;

  const isDestructive = variant === 'destructive';

  return (
    <ModalShell onClose={onClose} isBusy={isPending} labelledBy={titleId} className="max-w-md">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div className="flex items-center gap-3">
          {isDestructive ? (
            <div className="flex size-10 items-center justify-center rounded-full bg-error/12">
              <AlertTriangle className="size-5 text-error" aria-hidden="true" />
            </div>
          ) : null}
          <h2 id={titleId} className="text-lg font-semibold text-foreground">
            {title}
          </h2>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          disabled={isPending}
          aria-label={closeLabel}
          data-modal-close
        >
          <X className="size-5 text-muted-foreground" />
        </Button>
      </div>

      <div className="space-y-3 px-6 py-4">
        <p className="text-muted-foreground">{description}</p>
        {warning ? (
          <div className="rounded-md border border-warning/25 bg-warning/12 p-3">
            <p className="text-sm text-warning">{warning}</p>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-border px-6 py-4">
        <Button variant="ghost" type="button" onClick={onClose} disabled={isPending}>
          {cancelLabel}
        </Button>
        <Button
          variant={isDestructive ? 'destructive' : 'default'}
          type="button"
          onClick={onConfirm}
          disabled={isPending || confirmDisabled}
        >
          {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {confirmLabel}
        </Button>
      </div>
    </ModalShell>
  );
}
