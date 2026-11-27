import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';

function Splash() {
  return (
    <div className="splash" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className="visually-hidden">Loading…</span>
    </div>
  );
}

// Only for logged-in users: everyone else goes to /login, then comes back where they were.
export function ProtectedRoute() {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

// Login and register pages: a logged-in user has no reason to see them.
export function PublicOnlyRoute() {
  const { user, checking } = useAuth();
  if (checking) return <Splash />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}
