import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronDown, Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, MENU_CONTENT, MENU_ITEM } from '@/components/ui';
import type { ExportFormat } from '@/lib/api';
import { cn } from '@/lib/utils';

/** One line of the export menu: a format, or a variant of one (PDF with receipts). */
export interface ExportChoice {
  /** Tells variants of the same format apart; handed back to `onExport`. */
  key: string;
  format: ExportFormat;
  label: string;
}

interface ExportControlProps {
  /** Which formats to offer. Pages list only what their endpoint serves. */
  formats?: readonly ExportFormat[];
  /** Replaces `formats` when a page offers variants, e.g. a PDF with receipts. */
  choices?: readonly ExportChoice[];
  /** Resolve when the file is saved; reject to show `errorMessage`. */
  onExport: (format: ExportFormat, key: string) => Promise<unknown>;
  disabled?: boolean;
  /** Button text; defaults to t('common.export'). */
  exportLabel?: string;
  /**
   * Toasts after the run. Omit both when `onExport` toasts itself (e.g. a
   * message with a description) — the control then only owns the pending
   * state, never a double toast.
   */
  successMessage?: string | ((format: ExportFormat) => string);
  errorMessage?: string | ((error: unknown, format: ExportFormat) => string);
  /** Tooltip on the button, e.g. why it is disabled. */
  title?: string;
}

/**
 * The one export control in the app: a single "Export" button whose menu
 * lists the formats, so choosing a format and downloading are one act.
 *
 * It is not a format select beside a download button — two controls for
 * one job, where the select reads as a second action. Pages pass what their
 * endpoint serves and how to fetch it; the control owns the menu, the pending
 * state and the toasts. A page with a single format gets a plain button: a
 * menu of one is a click for nothing.
 */
export function ExportControl({
  formats = ['csv', 'xlsx', 'pdf'] as const,
  choices,
  onExport,
  disabled = false,
  exportLabel,
  successMessage,
  errorMessage,
  title,
}: ExportControlProps) {
  const { t } = useTranslation();
  const [pending, setPending] = useState(false);
  const items: readonly ExportChoice[] =
    choices ??
    formats.map((format) => ({
      key: format,
      format,
      label: t(`common.exportFormats.${format}`),
    }));

  const run = async ({ format, key }: ExportChoice) => {
    if (pending) return;
    setPending(true);
    try {
      await onExport(format, key);
      if (successMessage !== undefined) {
        toast.success(
          typeof successMessage === 'function' ? successMessage(format) : successMessage
        );
      }
    } catch (error) {
      if (errorMessage !== undefined) {
        toast.error(
          typeof errorMessage === 'function' ? errorMessage(error, format) : errorMessage
        );
      }
    } finally {
      setPending(false);
    }
  };

  const only = items.length === 1 ? items[0] : undefined;
  const button = (
    <Button
      variant="outline"
      className="min-h-[44px]"
      disabled={disabled || pending || items.length === 0}
      title={title}
      aria-busy={pending}
      onClick={only ? () => void run(only) : undefined}
    >
      <Download className={cn('h-4 w-4', pending && 'animate-pulse')} />
      {exportLabel ?? t('common.export')}
      {!only && <ChevronDown className="h-4 w-4 text-muted-foreground" />}
    </Button>
  );

  if (items.length <= 1) return button;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{button}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className={cn(MENU_CONTENT, 'min-w-[200px]')}
          aria-label={t('common.exportFormat')}
        >
          {items.map((item) => (
            <DropdownMenu.Item
              key={item.key}
              onSelect={() => void run(item)}
              className={cn(MENU_ITEM, 'min-h-[44px] justify-between gap-4')}
            >
              {item.label}
              <span className="text-xs text-muted-foreground">.{item.format}</span>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
