import { useCallback, useState } from 'react';
import { toast } from 'sonner';

/** What the toast says when the call lands, and when it fails without a reason. */
interface Outcome {
  success: string;
  failure: string;
}

/**
 * The form-and-confirm state every list screen with a create button carries:
 * which row is open in the form, which one is waiting on a delete
 * confirmation, and the toast either way.
 *
 * Eight screens had their own copy, and they had drifted: some showed the
 * server's reason on a failure and some a fixed "could not save", some cleared
 * the form before the toast and some after. A failure here says what the API
 * said — the client turns an RFC 7807 body into the error's message — and
 * falls back to `failure` only when there is nothing to say.
 */
export function useCrudPage<TItem>() {
  const [editing, setEditing] = useState<TItem | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<TItem | null>(null);

  const openCreate = useCallback(() => {
    setEditing(null);
    setIsFormOpen(true);
  }, []);

  const openEdit = useCallback((item: TItem) => {
    setEditing(item);
    setIsFormOpen(true);
  }, []);

  const closeForm = useCallback(() => {
    setIsFormOpen(false);
    setEditing(null);
  }, []);

  /** Runs the save for the row in the form, or a new one, and closes the form if it lands. */
  const save = useCallback(
    async (run: (editing: TItem | null) => Promise<unknown>, outcome: Outcome) => {
      try {
        await run(editing);
        closeForm();
        toast.success(outcome.success);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : outcome.failure);
      }
    },
    [editing, closeForm]
  );

  /** Deletes the row waiting on confirmation; nothing happens when none is. */
  const confirmDelete = useCallback(
    async (run: (item: TItem) => Promise<unknown>, outcome: Outcome) => {
      if (!deleting) return;
      try {
        await run(deleting);
        setDeleting(null);
        toast.success(outcome.success);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : outcome.failure);
      }
    },
    [deleting]
  );

  const askDelete = useCallback((item: TItem) => setDeleting(() => item), []);
  const cancelDelete = useCallback(() => setDeleting(null), []);

  return {
    editing,
    isFormOpen,
    openCreate,
    openEdit,
    closeForm,
    save,
    deleting,
    askDelete,
    cancelDelete,
    confirmDelete,
  };
}
