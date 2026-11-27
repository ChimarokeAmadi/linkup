import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import ChatRoom from '../components/ChatRoom.jsx';
import MembersPanel from '../components/MembersPanel.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useRooms } from '../context/RoomsContext.jsx';

// One chat room: header with Join/Leave, the conversation (for members) and the members panel.
// The room comes from the live room list, so member changes appear without a refresh.
export default function RoomPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { rooms, loading, upsertRoom } = useRooms();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [membersOpen, setMembersOpen] = useState(false);
  const closeMembers = useCallback(() => setMembersOpen(false), []);

  const room = rooms.find((r) => r._id === id);

  useEffect(() => {
    if (!room) return undefined;
    document.title = `#${room.name} · Linkup`;
    return () => {
      document.title = 'Linkup';
    };
  }, [room]);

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
        <Link to="/" className="icon-button back-link" aria-label="Back to rooms">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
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
        <button
          type="button"
          className="button button-ghost members-toggle"
          onClick={() => setMembersOpen(true)}
          aria-expanded={membersOpen}
          aria-controls="members-panel"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
          </svg>
          <span>{room.members.length}</span>
          <span className="visually-hidden">members</span>
        </button>
        <button className={`button ${joined ? 'button-ghost' : ''}`} onClick={toggleMembership} disabled={pending}>
          {pending ? (joined ? 'Leaving…' : 'Joining…') : joined ? 'Leave' : 'Join room'}
        </button>
      </header>
      {error && (
        <p className="alert room-error" role="alert">
          {error}
        </p>
      )}

      <div className="room-body">
        <section className="chat-area" aria-label="Conversation">
          {joined ? (
            <ChatRoom key={room._id} room={room} />
          ) : (
            <div className="empty-state join-prompt">
              <span className="join-icon" aria-hidden="true">
                #
              </span>
              <h2>Join #{room.name}</h2>
              <p className="muted">Join this room to read the conversation and send messages.</p>
              <button className="button" onClick={toggleMembership} disabled={pending}>
                {pending ? 'Joining…' : 'Join room'}
              </button>
            </div>
          )}
        </section>
        <MembersPanel members={room.members} open={membersOpen} onClose={closeMembers} />
      </div>
    </div>
  );
}
