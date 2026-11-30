import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createEventAction,
  deleteEventAction,
  type EventActionInput,
  getEventActions,
  updateEventAction,
} from '@/lib/api';
import { STALE_MEDIUM_MS } from '@/lib/constants';
import { recordTimelineKeys } from '@/lib/queryKeys';

const actionKeys = {
  all: ['event-actions'] as const,
  forType: (eventTypeId: string) => ['event-actions', eventTypeId] as const,
};

/** The actions of one event type: who is told when it happens. */
export function useEventActions(eventTypeId: string) {
  return useQuery({
    queryKey: actionKeys.forType(eventTypeId),
    queryFn: () => getEventActions(eventTypeId),
    staleTime: STALE_MEDIUM_MS,
  });
}

/** A save changes the type's own timeline too, which audits its actions. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: actionKeys.all });
    void queryClient.invalidateQueries({ queryKey: recordTimelineKeys.eventType() });
  };
}

export function useCreateEventAction() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (data: EventActionInput) => createEventAction(data),
    onSuccess: refresh,
  });
}

export function useUpdateEventAction() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<Omit<EventActionInput, 'eventTypeId'>>;
    }) => updateEventAction(id, data),
    onSuccess: refresh,
  });
}

export function useDeleteEventAction() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => deleteEventAction(id), onSuccess: refresh });
}
