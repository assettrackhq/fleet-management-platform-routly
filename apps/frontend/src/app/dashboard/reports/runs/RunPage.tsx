import { useNavigate, useParams } from '@tanstack/react-router';
import { PageBody, PageShell } from '@/components/ui';
import { RunViewer } from './RunViewer';

export default function RunPage() {
  const { runId } = useParams({ from: '/_authenticated/dashboard/reports/runs/$runId' });
  const navigate = useNavigate();
  return (
    <PageShell>
      <PageBody>
        <RunViewer
          key={runId}
          runId={runId}
          onRun={(id) =>
            void navigate({ to: '/dashboard/reports/runs/$runId', params: { runId: id } })
          }
        />
      </PageBody>
    </PageShell>
  );
}
