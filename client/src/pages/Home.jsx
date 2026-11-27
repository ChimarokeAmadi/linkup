import { useState } from 'react';
import { useNavigate } from 'react-router';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

// The logged-in area. Chat rooms arrive in phase 3; for now it confirms the session works.
export default function Home() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app">
      <header className="topbar">
        <Logo />
        <div className="topbar-user">
          <span className="avatar" aria-hidden="true">
            {user.username[0].toUpperCase()}
          </span>
          <span>{user.username}</span>
          <button className="button button-ghost" onClick={handleLogout} disabled={pending}>
            {pending ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      </header>
      <main className="empty-state">
        <h1>Hi {user.username} 👋</h1>
        <p className="muted">You're logged in as {user.email}. Chat rooms are coming next.</p>
      </main>
    </div>
  );
}
