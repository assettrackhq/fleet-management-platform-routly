import { Button, ErrorState, LoadingState } from '@routly/ui';
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { RecordPage, RecordPager, useRecordSiblings } from '@/components/records';
import { MobileTripReplay, TrackReplay } from '@/components/replay';
import { PageBody, PageShell } from '@/components/ui';
import { useTrip } from '@/hooks';
import { useIsNarrow } from '@/hooks/useMediaQuery';
import { useTripStatKeys } from '../tripRecord';
import { describeDetail } from '../tripRecord/describeDetail';
import { ExpenseSection, TripMetadataForm } from './components';
import { TripScoreBlock } from './components/TripScoreBlock';
import { useTripEdits } from './useTripEdits';

const ROUTE = '/_authenticated/dashboard/trips/$id';

/**
 * One trip on the record layout: the panel's fields down the left with the
 * score and the editable metadata under them, and the route replay, history,
 * notes and expenses as tabs on the right. The tab is in the URL, so the
 * panel's expand control lands on the tab the reader had open.
 */
export default function TripDetailPage() {
  const { t } = useTranslation();
  const mobile = useIsNarrow();
  const navigate = useNavigate();
  const { id: tripId } = useParams({ from: ROUTE });
  const { tab, list, t: focusAt, replay } = useSearch({ from: ROUTE });
  // The statistics the logbook panel shows for this trip, so the two agree.
  const statKeys = useTripStatKeys();
  const { data: trip, isLoading, error } = useTrip(tripId, statKeys);
  const edits = useTripEdits(tripId);
  const siblings = useRecordSiblings('trip', tripId);

  if (isLoading || !trip) {
    return (
      <PageShell>
        <PageBody>
          {isLoading ? (
            <LoadingState label={t('trips.loadingOne')} />
          ) : (
            <ErrorState
              title={t('trips.tripNotFound')}
              message={error?.message ?? t('records.notFoundHint')}
              action={
                <Button variant="outline" asChild>
                  <Link to="/dashboard/trips">{t('trips.backToTrips')}</Link>
                </Button>
              }
            />
          )}
        </PageBody>
      </PageShell>
    );
  }

  const described = describeDetail(t, trip, list ?? '');
  const replayProps = {
    vehicleId: trip.vehicleId,
    from: trip.startTime,
    to: trip.endTime,
    track: trip.track,
    focusAt,
    startAddress: trip.startPlace?.label ?? trip.startAddress,
    endAddress: trip.endPlace?.label ?? trip.endAddress,
  };
  const openReplay = () =>
    void navigate({
      to: '/dashboard/trips/$id',
      params: { id: tripId },
      search: (previous) => ({ ...previous, tab: 'map', replay: 1 }),
      resetScroll: false,
    });
  const descriptor = {
    ...described,
    tabs: [
      {
        id: 'map',
        label: t('trips.mapTab'),
        render: () =>
          mobile ? (
            <div className="space-y-3">
              <TrackReplay {...replayProps} mobilePreview />
              <Button onClick={openReplay} className="min-h-11 w-full">
                {t('replay.openReplay')}
              </Button>
            </div>
          ) : (
            <TrackReplay {...replayProps} />
          ),
      },
      ...(described.tabs ?? []),
      {
        id: 'expenses',
        label: t('trips.expenses'),
        render: () => (
          <ExpenseSection
            expenses={trip.expenses}
            totalExpenses={trip.totalExpenses}
            reimbursement={trip.reimbursement}
            onAdd={edits.addExpense}
            onDelete={edits.removeExpense}
            isLoading={edits.isChangingExpenses}
          />
        ),
      },
    ],
  };

  const page = (
    <RecordPage
      descriptor={descriptor}
      parent={{ label: t('trips.title'), to: '/dashboard/trips' }}
      // A cuid is 25 characters; its tail is what tells two apart at a glance.
      reference={`#${trip.id.slice(-6)}`}
      breadcrumbLabel={t('records.breadcrumb')}
      pager={
        siblings && (
          <RecordPager
            previousHref={siblings.previousHref}
            nextHref={siblings.nextHref}
            positionText={t('trips.listCountOf', {
              shown: siblings.position,
              total: siblings.total,
            })}
            previousLabel={t('common.previous')}
            nextLabel={t('common.next')}
          />
        )
      }
      tab={tab}
      onTabChange={(next) =>
        void navigate({
          to: '/dashboard/trips/$id',
          params: { id: tripId },
          search: (previous) => ({ ...previous, tab: next === 'map' ? undefined : next }),
          replace: true,
        })
      }
      aside={
        <>
          <TripScoreBlock tripId={tripId} />
          <TripMetadataForm trip={trip} onSave={edits.saveMetadata} isLoading={edits.isSaving} />
        </>
      }
    />
  );
  if (!mobile) return page;
  const showReplay = replay === 1 || Boolean(focusAt);
  return (
    <div className="relative h-full">
      <div
        className={showReplay ? 'invisible pointer-events-none h-full' : 'h-full'}
        aria-hidden={showReplay || undefined}
        inert={showReplay}
      >
        {page}
      </div>
      {showReplay && (
        <div className="absolute inset-0 z-30 bg-background">
          <MobileTripReplay
            {...replayProps}
            onExit={() =>
              void navigate({
                to: '/dashboard/trips/$id',
                params: { id: tripId },
                search: (previous) => ({
                  ...previous,
                  replay: undefined,
                  t: undefined,
                  tab: 'map',
                }),
                replace: true,
                resetScroll: false,
              })
            }
          />
        </div>
      )}
    </div>
  );
}
