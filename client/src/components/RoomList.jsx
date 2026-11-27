import { useState } from 'react';
import { NavLink } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { useRooms } from '../context/RoomsContext.jsx';

// The list of available chat rooms, fetched from the server and kept live by Socket.IO,
// with a search box to filter it.
export default function RoomList() {
  const { user } = useAuth();
  const { rooms, loading, error } = useRooms();
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const shown = q ? rooms.filter((r) => r.name.toLowerCase().includes(q) || r.description?.toLowerCase().includes(q)) : rooms;

  return (
    <nav className="sidebar" aria-label="Chat rooms">
      <div className="sidebar-head">
        <h2>Rooms</h2>
        <NavLink to="/" end className="button button-small">
          + New room
        </NavLink>
      </div>

      {rooms.length > 0 && (
        <div className="search">
          <label htmlFor="room-search" className="visually-hidden">
            Search rooms
          </label>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input id="room-search" type="search" placeholder="Search rooms" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      )}

      {loading && (
        <ul className="room-list" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="room-skeleton" />
          ))}
        </ul>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && rooms.length === 0 && <p className="muted sidebar-empty">No rooms yet. Create the first one.</p>}
      {rooms.length > 0 && shown.length === 0 && <p className="muted sidebar-empty">No rooms match “{query}”.</p>}

      <ul className="room-list">
        {shown.map((room) => {
          const joined = room.members.some((m) => m._id === user._id);
          return (
            <li key={room._id}>
              <NavLink to={`/rooms/${room._id}`} className="room-link">
                <span className="room-icon" aria-hidden="true">
                  #
                </span>
                <span className="room-link-text">
                  <span className="room-name">{room.name}</span>
                  <span className="room-meta">
                    {room.members.length} {room.members.length === 1 ? 'member' : 'members'}
                  </span>
                </span>
                {joined && <span className="badge">Joined</span>}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
