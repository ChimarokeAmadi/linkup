import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useRooms } from '../context/RoomsContext.jsx';

const TYPING_SHOWN_MS = 3000; // how long "x is typing…" stays without a new signal
const TYPING_SEND_EVERY_MS = 2000; // don't send a typing signal on every key press

// Everything the chat needs for one room:
//  - loads the message history over HTTP (50 at a time, older pages on demand)
//  - tells the server "I'm viewing this room" (room:enter), again after any reconnect
//  - receives new messages and typing signals in real time over Socket.IO
//  - sends messages, with the server's answer (saved, or an error)
export function useRoomChat(roomId) {
  const { socket } = useRooms();
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState('');
  const [typing, setTyping] = useState({}); // userId -> username
  const typingTimers = useRef({});
  const lastTypingSent = useRef(0);

  const clearTyping = useCallback((userId) => {
    clearTimeout(typingTimers.current[userId]);
    delete typingTimers.current[userId];
    setTyping((current) => {
      const next = { ...current };
      delete next[userId];
      return next;
    });
  }, []);

  // Adds messages, skipping any we already have, and keeps them in time order.
  const merge = useCallback((incoming) => {
    setMessages((current) => {
      const byId = new Map(current.map((m) => [m._id, m]));
      for (const m of incoming) byId.set(m._id, m);
      return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id));
    });
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    let cancelled = false;
    setMessages([]);
    setLoading(true);
    setError('');

    async function loadLatest() {
      try {
        const data = await api(`/rooms/${roomId}/messages`);
        if (cancelled) return;
        merge(data.messages);
        setHasMore((more) => more || data.hasMore);
        setError('');
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    // Server-side socket rooms are lost when the connection drops, so enter again on every
    // (re)connect, and reload the latest messages in case some arrived while offline.
    function enter() {
      socket.emit('room:enter', { roomId }, (reply) => {
        if (reply?.error && !cancelled) setError(reply.error);
      });
    }
    function onReconnect() {
      enter();
      loadLatest();
    }
    function onMessage(message) {
      if (message.room !== roomId) return;
      merge([message]);
      clearTyping(message.sender._id);
    }
    function onTyping({ roomId: id, user }) {
      if (id !== roomId) return;
      clearTimeout(typingTimers.current[user._id]);
      typingTimers.current[user._id] = setTimeout(() => clearTyping(user._id), TYPING_SHOWN_MS);
      setTyping((current) => ({ ...current, [user._id]: user.username }));
    }

    loadLatest();
    if (socket.connected) enter();
    socket.on('connect', onReconnect);
    socket.on('message:new', onMessage);
    socket.on('typing', onTyping);

    const timers = typingTimers.current;
    return () => {
      cancelled = true;
      socket.emit('room:exit', { roomId });
      socket.off('connect', onReconnect);
      socket.off('message:new', onMessage);
      socket.off('typing', onTyping);
      Object.values(timers).forEach(clearTimeout);
      typingTimers.current = {};
      setTyping({});
    };
  }, [socket, roomId, merge, clearTyping]);

  const loadOlder = useCallback(async () => {
    if (!messages.length) return;
    setLoadingOlder(true);
    try {
      const data = await api(`/rooms/${roomId}/messages?before=${encodeURIComponent(messages[0].createdAt)}`);
      merge(data.messages);
      setHasMore(data.hasMore);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingOlder(false);
    }
  }, [messages, roomId, merge]);

  // Resolves when the server has saved the message; throws with the server's reason otherwise.
  const send = useCallback(
    async (text) => {
      if (!socket?.connected) throw new Error("You're offline. Reconnecting…");
      let reply;
      try {
        reply = await socket.timeout(8000).emitWithAck('message:send', { roomId, text });
      } catch {
        throw new Error('The server did not answer. Please try again.');
      }
      if (reply.error) throw new Error(reply.error);
      merge([reply.message]);
    },
    [socket, roomId, merge],
  );

  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (socket?.connected && now - lastTypingSent.current > TYPING_SEND_EVERY_MS) {
      lastTypingSent.current = now;
      socket.emit('typing', { roomId });
    }
  }, [socket, roomId]);

  return { messages, hasMore, loading, loadingOlder, error, typing: Object.values(typing), loadOlder, send, notifyTyping };
}
