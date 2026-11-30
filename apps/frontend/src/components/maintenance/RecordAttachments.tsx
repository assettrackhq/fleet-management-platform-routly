import { Paperclip, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, DeleteConfirmModal } from '@/components/ui';
import { useDeleteRecordAttachment, useUploadRecordAttachments } from '@/hooks';
import type { MaintenanceAttachment, MaintenanceRecordView } from '@/lib/api';
import { getRecordAttachment } from '@/lib/api';
import { downloadBlobFile } from '@/lib/download';

interface RecordAttachmentsProps {
  record: MaintenanceRecordView;
}

/**
 * Receipts and work orders on a saved row. Files can only land on a row that
 * exists — a new record uploads after it is saved, not before.
 *
 * The list is kept here and patched by each upload and delete: the record the
 * modal was opened with is a snapshot, so reading its `attachments` showed a
 * deleted file until the modal was reopened. Downloads go through the
 * authenticated fetch — the API takes a Bearer header, not a cookie, so a plain
 * link to the file answers 401.
 */
export function RecordAttachments({ record }: RecordAttachmentsProps) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const uploader = useUploadRecordAttachments();
  const remover = useDeleteRecordAttachment();
  const [attachments, setAttachments] = useState(record.attachments ?? []);
  const [deleting, setDeleting] = useState<MaintenanceAttachment | null>(null);

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const added = await uploader.mutateAsync({ recordId: record.id, files: [...files] });
      setAttachments((prev) => [...prev, ...added]);
    } catch {
      toast.error(t('maintenance.attachFailed'));
    }
  };

  const download = async (attachment: MaintenanceAttachment) => {
    try {
      downloadBlobFile(await getRecordAttachment(record.id, attachment.id), attachment.fileName);
    } catch {
      toast.error(t('maintenance.attachmentOpenFailed'));
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await remover.mutateAsync({ recordId: record.id, attachmentId: deleting.id });
      setAttachments((prev) => prev.filter((row) => row.id !== deleting.id));
      setDeleting(null);
      toast.success(t('maintenance.attachmentDeleted'));
    } catch {
      toast.error(t('maintenance.attachmentDeleteFailed'));
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="font-medium text-sm">{t('maintenance.attachmentsTitle')}</span>
      {attachments.map((attachment) => (
        <div
          key={attachment.id}
          className="flex min-h-[44px] items-center gap-2 rounded-lg border border-border px-3"
        >
          <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" />
          <button
            type="button"
            className="min-h-[44px] min-w-0 flex-1 truncate text-left text-sm underline"
            onClick={() => void download(attachment)}
            aria-label={t('maintenance.openAttachment', { name: attachment.fileName })}
          >
            {attachment.fileName}
          </button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setDeleting(attachment)}
            aria-label={t('common.delete')}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <input
        ref={fileRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          void upload(e.target.files);
          e.target.value = '';
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-[44px] self-start"
        onClick={() => fileRef.current?.click()}
        disabled={uploader.isPending}
      >
        <Upload className="h-4 w-4" />
        {t('maintenance.attachmentsTitle')}
      </Button>
      <p className="text-muted-foreground text-xs">{t('maintenance.attachHint')}</p>

      <DeleteConfirmModal
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void remove()}
        title={t('maintenance.deleteAttachmentTitle')}
        message={t('maintenance.deleteAttachmentMessage', { name: deleting?.fileName ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        isLoading={remover.isPending}
      />
    </div>
  );
}
