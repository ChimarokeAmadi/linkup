import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api.js';

const AuthContext = createContext(null);

// Holds the logged-in user for the whole app. On load it asks the server "who am I?"
// (GET /api/auth/me): the httpOnly cookie proves the session, so a refresh keeps you logged in.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    api('/auth/me')
      .then(({ user }) => setUser(user))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  const value = {
    user,
    checking,
    async login(email, password) {
      const { user } = await api('/auth/login', { method: 'POST', body: { email, password } });
      setUser(user);
    },
    async register(fields) {
      const { user } = await api('/auth/register', { method: 'POST', body: fields });
      setUser(user);
    },
    async logout() {
      await api('/auth/logout', { method: 'POST' }).catch(() => {});
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
