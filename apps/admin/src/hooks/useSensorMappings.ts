import type { paths } from '@routly/sdk';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, sdk } from '@/lib/api';
import type { SensorDefinitions, SensorPreviewRow, TrackerMapping } from '@/lib/types';

type TrackerTypeParam =
  paths['/v1/admin/sensor-mappings/{trackerType}']['put']['parameters']['path']['trackerType'];

/**
 * What a tracker family's parameters are called.
 *
 * `io_239` means nothing to a calculator; `$pto` does. These endpoints edit the
 * document that connects them.
 */

export function useSensorMappings() {
  return useQuery({
    queryKey: ['sensor-mappings'],
    // Cast: the screens read the hand-written `TrackerMapping` (see lib/types).
    queryFn: () =>
      request(sdk.GET('/v1/admin/sensor-mappings')) as unknown as Promise<{
        data: TrackerMapping[];
      }>,
    staleTime: 60 * 1000,
  });
}

export function useSaveSensorMapping() {
  const queryClient = useQueryClient();
  return useMutation({
    // NOTE: `trackerType` travels in the path, the rest in the body.
    mutationFn: (input: { trackerType: string; definitions: SensorDefinitions; system: boolean }) =>
      request(
        sdk.PUT('/v1/admin/sensor-mappings/{trackerType}', {
          // The families come from the server's own list; the cast only covers
          // a family the contract has not named yet.
          params: {
            path: { trackerType: input.trackerType as TrackerTypeParam },
          },
          body: { definitions: input.definitions, system: input.system },
        })
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sensor-mappings'] }),
  });
}

/**
 * The mapping applied to a raw message.
 *
 * Not cached and not keyed on the definitions: an operator runs this while
 * editing, and a stale answer is worse than none — it says a mapping works
 * when the version being looked at does not.
 */
export function usePreviewSensorMapping() {
  return useMutation({
    mutationFn: (
      input: paths['/v1/admin/sensor-mappings/preview']['post']['requestBody']['content']['application/json']
    ): Promise<{ data: SensorPreviewRow[] }> =>
      request(sdk.POST('/v1/admin/sensor-mappings/preview', { body: input })),
  });
}
