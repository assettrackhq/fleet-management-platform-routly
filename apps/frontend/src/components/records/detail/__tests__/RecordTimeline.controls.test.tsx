import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecordTimeline } from '@/components/records/detail/RecordTimeline';
import i18n from '@/i18n';
import { item, resetTimeline, timeline } from './recordTimeline.support';

vi.mock(
  '@/hooks/useRecordTimeline',
  async () => (await import('./recordTimeline.support')).timelineHookMock
);
vi.mock('react-i18next', async () => (await import('./recordTimeline.support')).i18nMock);

beforeEach(resetTimeline);

function renderTimeline() {
  return render(<RecordTimeline type="trip" id="trip-1" />);
}

describe('RecordTimeline', () => {
  it('adds a runs filter and selects a custom run while retaining default rows', () => {
    timeline.pages[0].data.push(item({ id: 'runs:r1', kind: 'runs', runId: 'r1' }));
    const onSelect = vi.fn();
    render(
      <RecordTimeline
        type="report-template"
        id="t1"
        extraFilters={[{ kind: 'runs', label: 'Runs' }]}
        renderByKind={{ runs: () => <span>Completed report</span> }}
        onSelectByKind={{ runs: onSelect }}
      />
    );
    expect(screen.getByText('records.timelineUpdatedFields(tripType)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Completed report' }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ runId: 'r1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Runs' }));
    expect(timeline.seenKind).toBe('runs');
  });
  it('expands a change to field, before and after', () => {
    renderTimeline();
    fireEvent.click(screen.getByRole('button', { name: 'records.timelineDetails' }));
    expect(screen.getByText('tripType')).toBeInTheDocument();
    expect(screen.getByText('UNCLASSIFIED')).toBeInTheDocument();
    expect(screen.getByText(/BUSINESS/)).toBeInTheDocument();
  });
  it('filters by kind from the top', () => {
    renderTimeline();
    fireEvent.click(screen.getByRole('button', { name: 'records.timelineKindNote' }));
    expect(timeline.seenKind).toBe('note');
  });
  it('walks the cursor on demand', () => {
    renderTimeline();
    fireEvent.click(screen.getByRole('button', { name: 'records.timelineLoadMore' }));
    expect(timeline.fetchNextPage).toHaveBeenCalledTimes(1);
  });
  it('groups rows under their month', () => {
    renderTimeline();
    expect(document.querySelectorAll('section').length).toBe(1);
  });
  it('names the month in the interface language, not the browser one', async () => {
    await i18n.changeLanguage('ru');
    try {
      renderTimeline();
      expect(screen.getByRole('heading', { name: 'октябрь 2026 г.' })).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage('en');
    }
  });
});
