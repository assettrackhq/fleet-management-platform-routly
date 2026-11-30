import { useAuth } from '@/hooks/useAuth';
import { AuthenticatedView, LoadingScreen, LoginView } from './components';

export default function Home() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (isAuthenticated) {
    return <AuthenticatedView />;
  }

  return <LoginView />;
}
