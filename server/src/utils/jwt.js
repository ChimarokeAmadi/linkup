import jwt from 'jsonwebtoken';

export const TOKEN_COOKIE = 'linkup_token';
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

const SOCKET_TOKEN_TTL_SECONDS = 60;

// The login token only holds the user's id (`sub`). Everything else is read from the database.
export function signToken(userId, secret) {
  return jwt.sign({ sub: String(userId) }, secret, { algorithm: 'HS256', expiresIn: TOKEN_TTL_SECONDS });
}

// A one-minute token for opening a Socket.IO connection. In production the socket server is on
// another domain than the website, where the login cookie isn't sent, so the browser asks the API
// for this token and hands it to Socket.IO instead. It is marked "socket" so it can't be used to log in.
export function signSocketToken(userId, secret) {
  return jwt.sign({ sub: String(userId), purpose: 'socket' }, secret, { algorithm: 'HS256', expiresIn: SOCKET_TOKEN_TTL_SECONDS });
}

// Returns the user id, or null if the token is missing, tampered with, expired or of the wrong kind.
export function verifyToken(token, secret, purpose) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    return payload.purpose === purpose ? payload.sub : null;
  } catch {
    return null;
  }
}

// The token travels in an httpOnly cookie: the browser sends it automatically,
// and JavaScript in the page (including injected scripts) can't read it.
export function tokenCookieOptions(isProduction) {
  return {
    httpOnly: true,
    secure: isProduction, // HTTPS only in production
    sameSite: 'lax',
    path: '/',
    maxAge: TOKEN_TTL_SECONDS * 1000,
  };
}
