import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecordNotes } from '@/components/records/detail/RecordNotes';
import type { RecordNote } from '@/lib/api';

const mutateAsync = vi.fn();
let notes: RecordNote[] = [];
let me = 'user-1';
let admin = false;

vi.mock('@/hooks/useRecordNotes', () => ({
  useRecordNotes: () => ({ data: notes, isLoading: false }),
  useCreateRecordNote: () => ({ mutateAsync, isPending: false }),
  useUpdateRecordNote: () => ({ mutateAsync, isPending: false }),
  useDeleteRecordNote: () => ({ mutateAsync, isPending: false }),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { sub: me } }),
}));

vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({ isAdmin: admin }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function renderNotes() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <RecordNotes type="trip" id="trip-1" />
    </QueryClientProvider>
  );
}

function note(overrides: Partial<RecordNote> = {}): RecordNote {
  return {
    id: 'n1',
    targetType: 'trip',
    targetId: 'trip-1',
    authorId: 'user-1',
    authorName: 'Anna',
    body: 'Customer called',
    createdAt: '2026-10-07T06:00:00.000Z',
    updatedAt: '2026-10-07T06:00:00.000Z',
    ...overrides,
  };
}

beforeEach(() => {
  mutateAsync.mockReset();
  mutateAsync.mockResolvedValue({ id: 'n9' });
  notes = [note()];
  me = 'user-1';
  admin = false;
});

describe('RecordNotes', () => {
  it('lists notes with author and body', () => {
    renderNotes();

    expect(screen.getByText('Customer called')).toBeInTheDocument();
    expect(screen.getByText('Anna')).toBeInTheDocument();
  });

  it('adds what was typed', async () => {
    renderNotes();
    const box = screen.getByLabelText('records.notesAdd') as HTMLTextAreaElement;

    fireEvent.change(box, { target: { value: '  Running late  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'records.notesAdd' }));

    expect(mutateAsync).toHaveBeenCalledWith('Running late');
  });

  it('shows edit and delete on your own note', () => {
    renderNotes();

    expect(screen.getByRole('button', { name: 'records.notesEdit' })).toBeInTheDocument();
  });

  it('hides edit and delete on someone else\u2019s note unless you administer', () => {
    notes = [note({ authorId: 'user-2', authorName: 'Boris' })];
    renderNotes();

    expect(screen.queryByRole('button', { name: 'records.notesEdit' })).not.toBeInTheDocument();
  });

  it('shows edit and delete to an admin on anyone\u2019s note', () => {
    notes = [note({ authorId: 'user-2', authorName: 'Boris' })];
    admin = true;
    renderNotes();

    expect(screen.getByRole('button', { name: 'records.notesEdit' })).toBeInTheDocument();
  });

  it('labels the migrated system note', () => {
    notes = [note({ authorId: 'system', authorName: 'System' })];
    renderNotes();

    expect(screen.getByText('records.notesMigratedHint')).toBeInTheDocument();
  });

  it('asks twice before deleting', async () => {
    renderNotes();
    const del = screen.getByRole('button', { name: 'records.notesDelete' });

    fireEvent.click(del);
    expect(mutateAsync).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'records.notesConfirmDelete' }));
    expect(mutateAsync).toHaveBeenCalledWith('n1');
  });
});
