import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createRecordNote,
  deleteRecordNote,
  getRecordNotes,
  type RecordType,
  updateRecordNote,
} from '@/lib/api';
import { recordTimelineKeys } from '@/lib/queryKeys';

const noteKeys = {
  all: ['record-notes'] as const,
  list: (type: RecordType, id: string) => [...noteKeys.all, type, id] as const,
};

/** Notes pinned to a record, oldest first. */
export function useRecordNotes(type: RecordType, id: string | undefined) {
  return useQuery({
    queryKey: id ? noteKeys.list(type, id) : [...noteKeys.all, 'missing'],
    queryFn: () => getRecordNotes(type, id as string),
    enabled: Boolean(id),
    staleTime: 30 * 1000,
  });
}

function useInvalidateNotes(type: RecordType, id: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: noteKeys.list(type, id) });
    queryClient.invalidateQueries({ queryKey: recordTimelineKeys.forRecord(type, id) });
  };
}

export function useCreateRecordNote(type: RecordType, id: string) {
  const invalidate = useInvalidateNotes(type, id);
  return useMutation({
    mutationFn: (body: string) => createRecordNote(type, id, body),
    onSuccess: invalidate,
  });
}

export function useUpdateRecordNote(type: RecordType, id: string) {
  const invalidate = useInvalidateNotes(type, id);
  return useMutation({
    mutationFn: ({ noteId, body }: { noteId: string; body: string }) =>
      updateRecordNote(type, id, noteId, body),
    onSuccess: invalidate,
  });
}

export function useDeleteRecordNote(type: RecordType, id: string) {
  const invalidate = useInvalidateNotes(type, id);
  return useMutation({
    mutationFn: (noteId: string) => deleteRecordNote(type, id, noteId),
    onSuccess: invalidate,
  });
}
