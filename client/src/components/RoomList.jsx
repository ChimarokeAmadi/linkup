import { NavLink } from 'react-router';
import { useAuth } from '../context/AuthContext.jsx';
import { useRooms } from '../context/RoomsContext.jsx';

// The list of available chat rooms, fetched from the server and kept live by Socket.IO.
export default function RoomList() {
  const { user } = useAuth();
  const { rooms, loading, error } = useRooms();

  return (
    <nav className="sidebar" aria-label="Chat rooms">
      <div className="sidebar-head">
        <h2>Rooms</h2>
        <NavLink to="/" end className="button button-small">
          + New room
        </NavLink>
      </div>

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

      <ul className="room-list">
        {rooms.map((room) => {
          const joined = room.members.some((m) => m._id === user._id);
          return (
            <li key={room._id}>
              <NavLink to={`/rooms/${room._id}`} className="room-link">
                <span className="room-hash" aria-hidden="true">
                  #
                </span>
                <span className="room-link-text">
                  <span className="room-name">{room.name}</span>
                  <span className="room-meta">
                    {room.members.length} {room.members.length === 1 ? 'member' : 'members'}
                    {joined && ' · Joined'}
                  </span>
                </span>
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
