import { Fragment, useLayoutEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import Avatar from './Avatar.jsx';

const GROUP_WITHIN_MS = 5 * 60 * 1000; // messages from the same person within 5 minutes share one header

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const fullFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' });

function dayLabel(date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return dayFormat.format(date);
}

// The conversation: date separators, then messages grouped by sender, each group
// showing who sent it and when. Your own messages are highlighted.
export default function MessageList({ messages, hasMore, loadingOlder, onLoadOlder }) {
  const { user } = useAuth();
  const scroller = useRef(null);
  const previous = useRef({ count: 0, firstId: null, height: 0 });

  // Scrolling: stay at the bottom as messages arrive (unless you scrolled up to read),
  // and keep your place when older messages are added on top.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const prev = previous.current;
    const firstId = messages[0]?._id ?? null;
    if (prev.firstId && firstId !== prev.firstId && messages.length > prev.count) {
      el.scrollTop += el.scrollHeight - prev.height; // older page loaded above
    } else {
      const last = messages.at(-1);
      const nearBottom = prev.height - el.scrollTop - el.clientHeight < 120;
      if (prev.count === 0 || nearBottom || last?.sender._id === user._id) el.scrollTop = el.scrollHeight;
    }
    previous.current = { count: messages.length, firstId, height: el.scrollHeight };
  }, [messages, user._id]);

  return (
    <div className="messages" ref={scroller} role="log" aria-live="polite" aria-label="Messages">
      {hasMore && (
        <button className="button button-ghost button-small load-older" onClick={onLoadOlder} disabled={loadingOlder}>
          {loadingOlder ? 'Loading…' : 'Load earlier messages'}
        </button>
      )}
      {messages.length === 0 && <p className="muted messages-empty">No messages yet. Say hello 👋</p>}

      {messages.map((message, i) => {
        const date = new Date(message.createdAt);
        const prev = messages[i - 1];
        const prevDate = prev && new Date(prev.createdAt);
        const newDay = !prev || prevDate.toDateString() !== date.toDateString();
        const startsGroup = newDay || prev.sender._id !== message.sender._id || date - prevDate > GROUP_WITHIN_MS;
        const mine = message.sender._id === user._id;

        return (
          <Fragment key={message._id}>
            {newDay && (
              <div className="day-separator" role="separator">
                <span>{dayLabel(date)}</span>
              </div>
            )}
            <div className={`message ${mine ? 'mine' : ''} ${startsGroup ? 'group-start' : ''}`}>
              <div className="message-gutter">{startsGroup && <Avatar name={message.sender.username} size={36} />}</div>
              <div className="message-content">
                {startsGroup && (
                  <div className="message-meta">
                    <span className="message-author">{mine ? 'You' : message.sender.username}</span>
                    <time dateTime={message.createdAt} title={fullFormat.format(date)}>
                      {timeFormat.format(date)}
                    </time>
                  </div>
                )}
                <p className="message-text" title={startsGroup ? undefined : timeFormat.format(date)}>
                  {message.text}
                </p>
              </div>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
