import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button, Card, EmptyState, Spinner } from '@/components/ui';
import { useCreateRecordNote, useRecordNotes, useRole } from '@/hooks';
import { useAuth } from '@/hooks/useAuth';
import type { RecordType } from '@/lib/api';
import { NoteCard } from './NoteCard';

/**
 * Notes pinned to a record, oldest first.
 *
 * A dispatcher telling the next shift something the numbers cannot: anyone in
 * the organisation may write; changing someone else's words is the author's
 * or an admin's call, and the buttons simply do not render otherwise.
 */
export function RecordNotes({ type, id }: { type: RecordType; id: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isAdmin } = useRole();
  const { data, isLoading } = useRecordNotes(type, id);
  const create = useCreateRecordNote(type, id);
  const [draft, setDraft] = useState('');

  const notes = data ?? [];

  const add = async () => {
    const body = draft.trim();
    if (!body) return;
    try {
      await create.mutateAsync(body);
      setDraft('');
      toast.success(t('records.notesSaved'));
    } catch {
      toast.error(t('records.notesSaveFailed'));
    }
  };

  return (
    <Card className="p-4">
      <h3 className="mb-3 text-sm font-medium text-foreground">{t('records.notesTitle')}</h3>
      {isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : notes.length === 0 ? (
        <EmptyState title={t('records.notesEmpty')} />
      ) : (
        <div className="space-y-4">
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              type={type}
              recordId={id}
              note={note}
              canModerate={note.authorId === user?.sub || isAdmin}
            />
          ))}
        </div>
      )}
      <div className="mt-4 space-y-2 border-t border-border pt-4">
        <textarea
          aria-label={t('records.notesAdd')}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={2}
          maxLength={5000}
          placeholder={t('records.notesPlaceholder')}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <Button size="sm" onClick={add} disabled={!draft.trim() || create.isPending}>
          {t('records.notesAdd')}
        </Button>
      </div>
    </Card>
  );
}
