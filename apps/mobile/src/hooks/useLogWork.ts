import { useRef, useState } from 'react';
import { drainQueue, type RecordBody } from '@/lib/maintenanceForm';
import { useLogRecord, useUpdateRecord, useUploadAttachment } from './useMaintenance';

const MAX_PHOTOS = 10;

/**
 * Photos waiting for a record. The ref mirrors the state so an upload loop
 * that outlives a render still removes from the current queue, not the one it
 * started with.
 */
function usePhotoQueue() {
  const { mutateAsync: upload, isPending: isUploading } = useUploadAttachment();
  const [queue, setQueue] = useState<string[]>([]);
  const queueRef = useRef<string[]>([]);

  const replace = (next: string[]) => {
    queueRef.current = next;
    setQueue(next);
  };
  const add = (uri: string) => {
    if (queueRef.current.length < MAX_PHOTOS) replace([...queueRef.current, uri]);
  };
  const remove = (uri: string) => replace(queueRef.current.filter((queued) => queued !== uri));
  const flush = (recordId: string) =>
    drainQueue(
      queueRef.current,
      (uri) =>
        upload({
          recordId,
          file: { uri, name: `photo-${Date.now()}.jpg`, mimeType: 'image/jpeg' },
        }),
      remove
    );

  return { queue, add, remove, flush, isUploading };
}

export type SaveOutcome = 'saved' | 'failed' | 'photosFailed';

/**
 * Saving a piece of work, then its photos.
 *
 * Once the record exists its id is kept, so the form is in edit mode from then
 * on: a photo that fails leaves the record saved and the photo queued, and the
 * next Save updates that record and sends only what is still queued — it
 * never logs the work a second time.
 */
export function useLogWork(vehicleId: string, initialRecordId?: string) {
  const { mutateAsync: log, isPending: isLogging } = useLogRecord();
  const { mutateAsync: update, isPending: isUpdating } = useUpdateRecord();
  const photos = usePhotoQueue();
  const [recordId, setRecordId] = useState(initialRecordId);

  const save = async (body: RecordBody): Promise<SaveOutcome> => {
    let id = recordId;
    try {
      if (id) {
        await update({ id, body });
      } else {
        id = (await log({ vehicleId, ...body }))?.id;
        setRecordId(id);
      }
    } catch {
      return 'failed';
    }
    if (!id) return 'saved';
    try {
      await photos.flush(id);
      return 'saved';
    } catch {
      return 'photosFailed';
    }
  };

  /** A new photo: queued, and sent straight away once there is a record. */
  const addPhoto = async (uri: string): Promise<SaveOutcome> => {
    photos.add(uri);
    if (!recordId) return 'saved';
    try {
      await photos.flush(recordId);
      return 'saved';
    } catch {
      return 'photosFailed';
    }
  };

  return {
    recordId,
    save,
    addPhoto,
    queue: photos.queue,
    removePhoto: photos.remove,
    isSaving: isLogging || isUpdating || photos.isUploading,
  };
}
