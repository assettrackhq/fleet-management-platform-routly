import { vi } from 'vitest';
import type { TimelineItem } from '@/lib/api';

// Shared by the split RecordTimeline suites. Each suite wires these into
// `vi.mock` through a dynamic import, because `vi.mock` is only hoisted inside
// the test file that calls it.
export const timeline = {
  fetchNextPage: vi.fn(),
  pages: [] as { data: TimelineItem[]; nextCursor: string | null }[],
  seenKind: undefined as string | undefined,
};

export const timelineHookMock = {
  useRecordTimeline: (_type: string, _id: string, kind?: string) => {
    timeline.seenKind = kind;
    return {
      data: { pages: timeline.pages },
      isLoading: false,
      fetchNextPage: timeline.fetchNextPage,
      hasNextPage: timeline.pages.some((page) => page.nextCursor),
      isFetchingNextPage: false,
    };
  },
};

export const i18nMock = {
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const values = Object.entries(options ?? {})
        .filter(([name]) => name !== 'defaultValue')
        .map(([, value]) => String(value));
      return values.length > 0 ? `${key}(${values.join('|')})` : key;
    },
    i18n: { exists: () => false },
  }),
};

export function item(overrides: Partial<TimelineItem> = {}): TimelineItem {
  return {
    id: 'change:1',
    kind: 'change',
    at: '2026-10-07T07:00:00.000Z',
    actor: { type: 'USER', name: 'Anna' },
    summary: 'Anna updated tripType',
    changes: { tripType: { from: 'UNCLASSIFIED', to: 'BUSINESS' } },
    ...overrides,
  };
}

export function resetTimeline() {
  timeline.fetchNextPage.mockReset();
  timeline.seenKind = undefined;
  timeline.pages = [
    {
      data: [
        item(),
        {
          id: 'note:n1',
          kind: 'note',
          at: '2026-10-06T06:00:00.000Z',
          actor: { type: 'USER', name: 'Boris' },
          summary: 'Customer called',
          noteId: 'n1',
        },
      ],
      nextCursor: 'cursor-1',
    },
  ];
}
