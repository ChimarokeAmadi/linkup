import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import Avatar from './Avatar.jsx';

// The room's members. A column on wide screens; on tablets and phones a drawer
// that slides in from the right (opened from the room header, closed with ✕, Esc or the backdrop).
export default function MembersPanel({ members, open, onClose }) {
  const { user } = useAuth();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // You first, then everyone else alphabetically.
  const sorted = [...members].sort((a, b) => (a._id === user._id ? -1 : b._id === user._id ? 1 : a.username.localeCompare(b.username)));

  return (
    <>
      <div className={`drawer-backdrop ${open ? 'open' : ''}`} onClick={onClose} aria-hidden="true" />
      <aside id="members-panel" className={`members ${open ? 'open' : ''}`} aria-labelledby="members-title">
        <div className="members-head">
          <h2 id="members-title">
            Members <span className="count">{members.length}</span>
          </h2>
          <button type="button" className="icon-button members-close" onClick={onClose} aria-label="Close members">
            ✕
          </button>
        </div>
        {members.length === 0 ? (
          <p className="muted">Nobody is in this room yet.</p>
        ) : (
          <ul>
            {sorted.map((m) => (
              <li key={m._id}>
                <Avatar name={m.username} size={30} />
                <span className="member-name">
                  {m.username}
                  {m._id === user._id && <span className="muted"> (you)</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </>
  );
}
