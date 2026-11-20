import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { PageSkeleton } from '@/components/ui/Status';
import { useAuth } from '@/context/auth';

/*
  Wraps pages that need a signed-in user. This is only a convenience: it saves
  visitors from a broken page. The real protection is on the server, where every
  account endpoint checks the session itself.
*/
export default function RequireAuth() {
  const { ready, user } = useAuth();
  const location = useLocation();

  if (!ready) return <PageSkeleton />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return <Outlet />;
}
