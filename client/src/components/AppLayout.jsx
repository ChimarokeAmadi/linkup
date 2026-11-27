import { useState } from 'react';
import { Outlet, useMatch, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { RoomsProvider, useRooms } from '../context/RoomsContext.jsx';
import Avatar from './Avatar.jsx';
import Logo from './Logo.jsx';
import RoomList from './RoomList.jsx';
import ThemeToggle from './ThemeToggle.jsx';

// The logged-in screen: top bar, room list on the left, the current page on the right.
export default function AppLayout() {
  return (
    <RoomsProvider>
      <Shell />
    </RoomsProvider>
  );
}

function Shell() {
  const { user, logout } = useAuth();
  const { connected } = useRooms();
  const navigate = useNavigate();
  const inRoom = Boolean(useMatch('/rooms/:id'));
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app" data-view={inRoom ? 'room' : 'lobby'}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="topbar">
        <Logo />
        <div className="topbar-user">
          <span className={`live ${connected ? 'on' : ''}`} role="status">
            <span className="live-dot" aria-hidden="true" />
            {connected ? 'Live' : 'Connecting…'}
          </span>
          <ThemeToggle />
          <Avatar name={user.username} />
          <span className="topbar-name">{user.username}</span>
          <button className="button button-ghost" onClick={handleLogout} disabled={pending}>
            {pending ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      </header>
      <div className="workspace">
        <RoomList />
        <main className="main" id="main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
