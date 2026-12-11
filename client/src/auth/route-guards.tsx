import { Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from '../services';

/** Pages for signed-in users. Others go to sign in, remembering where they were headed. */
export function RequireAuth() {
  const session = useSession();
  const location = useLocation();
  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

/** Sign-in and register pages. Signed-in users go back to where they were headed. */
export function PublicOnly() {
  const session = useSession();
  const location = useLocation();
  if (session) {
    return <Navigate to={returnPath(location.state)} replace />;
  }
  return <Outlet />;
}

/** Admin pages, inside RequireAuth. Other users go back to the events page. */
export function RequireAdmin() {
  const session = useSession();
  if (session?.user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

function returnPath(state: unknown): string {
  if (
    typeof state === 'object' &&
    state !== null &&
    'from' in state &&
    typeof state.from === 'string'
  ) {
    return state.from;
  }
  return '/';
}
