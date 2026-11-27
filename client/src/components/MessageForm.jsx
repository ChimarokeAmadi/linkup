import { useLayoutEffect, useRef, useState } from 'react';
import { useRooms } from '../context/RoomsContext.jsx';

const MAX_LENGTH = 2000;

// The box for writing and sending a message. Enter sends; Shift+Enter starts a new line.
export default function MessageForm({ roomName, onSend, onTyping }) {
  const { connected } = useRooms();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const input = useRef(null);

  // Grow with the text, up to about 6 lines.
  useLayoutEffect(() => {
    const el = input.current;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  async function submit(e) {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    setPending(true);
    setError('');
    try {
      await onSend(trimmed);
      setText('');
    } catch (err) {
      setError(err.message); // keep the text so nothing is lost
    } finally {
      setPending(false);
      input.current?.focus();
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  }

  const remaining = MAX_LENGTH - text.length;

  return (
    <form className="message-form" onSubmit={submit}>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <div className="message-form-row">
        <label htmlFor="message-input" className="visually-hidden">
          Message #{roomName}
        </label>
        <textarea
          id="message-input"
          ref={input}
          rows={1}
          value={text}
          maxLength={MAX_LENGTH}
          placeholder={connected ? `Message #${roomName}` : 'Reconnecting…'}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value) onTyping();
          }}
          onKeyDown={handleKeyDown}
          autoFocus
        />
        <button className="button send-button" type="submit" disabled={!text.trim() || pending || !connected} aria-label="Send message">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M22 2 11 13" />
            <path d="M22 2 15 22l-4-9-9-4z" />
          </svg>
        </button>
      </div>
      <p className="message-hint">
        {remaining < 200 ? `${remaining} characters left` : 'Enter to send · Shift + Enter for a new line'}
      </p>
    </form>
  );
}
