import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from '../api.js';

const RoomsContext = createContext(null);

// Keeps the list of chat rooms for the logged-in area, and keeps it live:
// a Socket.IO connection receives "room:updated" whenever any user creates,
// joins or leaves a room, so every open browser sees the change at once.
export function RoomsProvider({ children }) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  // Add a new room or replace an existing one (newest rooms first).
  const upsertRoom = useCallback((room) => {
    setRooms((current) => {
      const index = current.findIndex((r) => r._id === room._id);
      if (index === -1) return [room, ...current];
      const next = [...current];
      next[index] = room;
      return next;
    });
  }, []);

  const loadRooms = useCallback(async () => {
    try {
      const { rooms } = await api('/rooms');
      setRooms(rooms);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRooms();
    // Same origin as the page (Vite forwards /socket.io), so the login cookie is sent.
    const s = io({ withCredentials: true });
    let firstConnect = true;
    s.on('connect', () => {
      setConnected(true);
      if (!firstConnect) loadRooms(); // catch up on anything missed while offline
      firstConnect = false;
    });
    s.on('disconnect', () => setConnected(false));
    s.on('room:updated', upsertRoom);
    setSocket(s);
    return () => {
      s.close();
    };
  }, [loadRooms, upsertRoom]);

  return (
    <RoomsContext.Provider value={{ rooms, loading, error, upsertRoom, socket, connected }}>{children}</RoomsContext.Provider>
  );
}

export function useRooms() {
  return useContext(RoomsContext);
}
