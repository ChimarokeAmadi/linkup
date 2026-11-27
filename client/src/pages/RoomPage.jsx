import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import Avatar from '../components/Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useRooms } from '../context/RoomsContext.jsx';

// One chat room: its details, a Join/Leave button and the members list.
// The room comes from the live room list, so member changes appear without a refresh.
export default function RoomPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { rooms, loading, upsertRoom } = useRooms();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const room = rooms.find((r) => r._id === id);
  if (loading) return <div className="spinner center" role="status" aria-label="Loading room" />;
  if (!room) {
    return (
      <div className="empty-state">
        <h1>Room not found</h1>
        <p className="muted">It may have been removed.</p>
        <Link to="/">Back to rooms</Link>
      </div>
    );
  }

  const joined = room.members.some((m) => m._id === user._id);

  async function toggleMembership() {
    setPending(true);
    setError('');
    try {
      const { room: updated } = await api(`/rooms/${room._id}/${joined ? 'leave' : 'join'}`, { method: 'POST' });
      upsertRoom(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="room">
      <header className="room-head">
        <Link to="/" className="back-link" aria-label="Back to rooms">
          ←
        </Link>
        <div className="room-title">
          <h1>
            <span className="room-hash" aria-hidden="true">
              #
            </span>
            {room.name}
          </h1>
          <p className="muted">{room.description || `Created by ${room.createdBy?.username ?? 'a former user'}`}</p>
        </div>
        <button className={`button ${joined ? 'button-ghost' : ''}`} onClick={toggleMembership} disabled={pending}>
          {pending ? (joined ? 'Leaving…' : 'Joining…') : joined ? 'Leave room' : 'Join room'}
        </button>
      </header>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      <div className="room-body">
        <section className="chat-area" aria-label="Messages">
          {joined ? (
            <div className="empty-state">
              <p className="muted">You're in #{room.name}. Messages will appear here.</p>
            </div>
          ) : (
            <div className="empty-state">
              <p className="muted">Join this room to take part in the conversation.</p>
            </div>
          )}
        </section>

        <aside className="members" aria-labelledby="members-title">
          <h2 id="members-title">
            Members <span className="count">{room.members.length}</span>
          </h2>
          {room.members.length === 0 ? (
            <p className="muted">Nobody is in this room yet.</p>
          ) : (
            <ul>
              {room.members.map((m) => (
                <li key={m._id}>
                  <Avatar name={m.username} size={28} />
                  <span>
                    {m.username}
                    {m._id === user._id && <span className="muted"> (you)</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
