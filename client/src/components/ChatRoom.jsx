import { useRoomChat } from '../hooks/useRoomChat.js';
import MessageForm from './MessageForm.jsx';
import MessageList from './MessageList.jsx';

function typingText(names) {
  if (names.length === 1) return `${names[0]} is typing…`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
  return 'Several people are typing…';
}

// The conversation of one room: messages, who is typing, and the message box.
export default function ChatRoom({ room }) {
  const chat = useRoomChat(room._id);

  return (
    <div className="chat">
      {chat.loading ? (
        <div className="spinner center" role="status" aria-label="Loading messages" />
      ) : (
        <MessageList messages={chat.messages} hasMore={chat.hasMore} loadingOlder={chat.loadingOlder} onLoadOlder={chat.loadOlder} />
      )}
      {chat.error && (
        <p className="alert chat-error" role="alert">
          {chat.error}
        </p>
      )}
      <p className="typing" aria-live="polite">
        {chat.typing.length > 0 && typingText(chat.typing)}
      </p>
      <MessageForm roomName={room.name} onSend={chat.send} onTyping={chat.notifyTyping} />
    </div>
  );
}
