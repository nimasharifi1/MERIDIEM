import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';

import { PageSkeleton } from '@/components/ui/Status';
import { useAuth } from '@/context/auth';
import useDocumentTitle from '@/lib/useDocumentTitle';

function NoAccess() {
  useDocumentTitle('No access');
  return (
    <main className="container-page py-24">
      <p className="type-label text-umber">Admin</p>
      <h1 className="mt-4 font-display text-h2">
        You do not have access to this area.
      </h1>
      <p className="mt-4 max-w-[62ch] text-body text-umber">
        This account is not an administrator. If you think it should be, ask the
        store owner.
      </p>
      <Link to="/" className="link-draw mt-8 inline-block text-body">
        Back to the store
      </Link>
    </main>
  );
}

/*
  Wraps every admin page. Only a convenience: it saves people from a broken screen.
  The real lock is on the server, where every /api/admin route checks the role
  against the database on every request.
*/
export default function RequireAdmin() {
  const { ready, user } = useAuth();
  const location = useLocation();

  if (!ready) return <PageSkeleton />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (user.role !== 'admin') return <NoAccess />;
  return <Outlet />;
}
