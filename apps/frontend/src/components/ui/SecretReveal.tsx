import { AlertTriangle, Check, Copy, KeyRound } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ModalShell } from '@/components/ui';
import { useResetOnChange } from '@/hooks/useResetOnChange';

interface SecretRevealProps {
  isOpen: boolean;
  secret: string;
  onClose: () => void;
  /** Defaults to the webhook signing secret, which is what this was built for. */
  title?: string;
  /** The line above the value, saying why this is the only chance to copy it. */
  warning?: string;
  copyLabel?: string;
}

/**
 * A secret, shown once.
 *
 * Two features now issue something the server keeps only a digest of — a
 * webhook signing secret and an API key — and both need the same screen: the
 * value, a warning that it does not come back, and a copy button. It moved out
 * of the webhooks folder when the second one arrived rather than being pasted
 * into it.
 */
export function SecretReveal({
  isOpen,
  secret,
  onClose,
  title,
  warning,
  copyLabel,
}: SecretRevealProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const titleId = useId();
  const resetTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // A copy confirmation that fires after the dialog is gone would set state on
  // an unmounted component.
  useEffect(() => () => clearTimeout(resetTimer.current), []);

  // Pages keep this mounted closed; a reveal opened within two seconds of the
  // last copy would otherwise open already saying "copied".
  useResetOnChange([isOpen, secret], () => {
    clearTimeout(resetTimer.current);
    setCopied(false);
  });

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable; the value is still selectable.
    }
  };

  return (
    <ModalShell onClose={onClose} labelledBy={titleId}>
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border">
        <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center">
          <KeyRound className="w-5 h-5 text-accent" />
        </div>
        <h2 id={titleId} className="text-lg font-semibold text-foreground">
          {title ?? t('admin.signingSecret')}
        </h2>
      </div>

      <div className="px-6 py-4 space-y-3">
        <div className="flex items-start gap-2 p-3 bg-warning/12 border border-warning/25 rounded-md">
          <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
          <p className="text-sm text-warning">{warning ?? t('admin.secretWarning')}</p>
        </div>

        <div className="flex items-center gap-2">
          <code className="flex-1 px-3 py-2 text-sm font-mono bg-muted border border-border rounded-lg break-all">
            {secret}
          </code>
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            onClick={handleCopy}
            aria-label={copyLabel ?? t('admin.copySecret')}
          >
            {copied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-end px-6 py-4 border-t border-border">
        <Button onClick={onClose}>{t('admin.done')}</Button>
      </div>
    </ModalShell>
  );
}
