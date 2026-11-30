import { createLazyFileRoute } from '@tanstack/react-router';
import ConsentPage from '@/app/oauth/consent/page';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

// Outside the app shell: a person deciding about an agent needs this card and
// nothing else. Signed out (a session that lapsed mid-flow), the sign-in form
// shows instead, and signing in resumes the same authorization.
export const Route = createLazyFileRoute('/oauth/consent')({
  component: () => (
    <ProtectedRoute>
      <ConsentPage />
    </ProtectedRoute>
  ),
});
