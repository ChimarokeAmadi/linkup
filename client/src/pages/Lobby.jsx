import CreateChatRoomForm from '../components/CreateChatRoomForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';

// Shown at "/": a welcome and the form to create a room.
export default function Lobby() {
  const { user } = useAuth();
  return (
    <div className="lobby">
      <div>
        <h1>Hi {user.username} 👋</h1>
        <p className="muted">Pick a room from the list, or create a new one.</p>
      </div>
      <CreateChatRoomForm />
    </div>
  );
}
