import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui';
import { useDeleteRecordNote, useUpdateRecordNote } from '@/hooks';
import { useNow } from '@/hooks/useNow';
import type { RecordNote, RecordType } from '@/lib/api';
import { formatTimeAgo } from '@/lib/formatters';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

export function NoteCard({
  type,
  recordId,
  note,
  canModerate,
}: {
  type: RecordType;
  recordId: string;
  note: RecordNote;
  canModerate: boolean;
}) {
  const { t } = useTranslation();
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.body);
  const [armingDelete, setArmingDelete] = useState(false);
  const update = useUpdateRecordNote(type, recordId);
  const remove = useDeleteRecordNote(type, recordId);

  const authorName = note.authorId === 'system' ? t('records.notesSystemAuthor') : note.authorName;
  const when = formatTimeAgo(note.createdAt, new Date(now));

  const save = async () => {
    const body = draft.trim();
    if (!body) return;
    try {
      await update.mutateAsync({ noteId: note.id, body });
      setEditing(false);
      toast.success(t('records.notesSaved'));
    } catch {
      toast.error(t('records.notesSaveFailed'));
    }
  };

  const destroy = async () => {
    if (!armingDelete) {
      setArmingDelete(true);
      return;
    }
    try {
      await remove.mutateAsync(note.id);
      toast.success(t('records.notesDeleted'));
    } catch {
      toast.error(t('records.notesDeleteFailed'));
    } finally {
      setArmingDelete(false);
    }
  };

  return (
    <div className="flex gap-3">
      <div
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium text-secondary-foreground"
      >
        {initials(authorName)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-medium text-foreground">{authorName}</span>
          {when ? (
            <span
              className="text-xs tabular-nums text-muted-foreground"
              title={formatDateTime(new Date(note.createdAt), DATETIME_SECONDS)}
            >
              {when}
            </span>
          ) : null}
        </div>
        {editing ? (
          <div className="mt-2 space-y-2">
            <textarea
              aria-label={t('records.notesTitle')}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={3}
              maxLength={5000}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={!draft.trim() || update.isPending}>
                {t('records.notesSave')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setEditing(false);
                  setDraft(note.body);
                }}
              >
                {t('records.notesCancel')}
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{note.body}</p>
        )}
        {note.authorId === 'system' ? (
          <p className="mt-1 text-xs text-muted-foreground">{t('records.notesMigratedHint')}</p>
        ) : null}
        {canModerate && !editing ? (
          <div className="mt-1 flex gap-3">
            <button
              type="button"
              onClick={() => {
                setDraft(note.body);
                setEditing(true);
              }}
              className="text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              {t('records.notesEdit')}
            </button>
            <button
              type="button"
              onClick={destroy}
              onBlur={() => setArmingDelete(false)}
              className="text-xs text-muted-foreground transition-colors hover:text-destructive"
            >
              {armingDelete ? t('records.notesConfirmDelete') : t('records.notesDelete')}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
