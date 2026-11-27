import jwt from 'jsonwebtoken';

export const TOKEN_COOKIE = 'linkup_token';
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

// The token only holds the user's id (`sub`). Everything else is read from the database.
export function signToken(userId, secret) {
  return jwt.sign({ sub: String(userId) }, secret, { algorithm: 'HS256', expiresIn: TOKEN_TTL_SECONDS });
}

// Returns the user id, or null if the token is missing, tampered with or expired.
export function verifyToken(token, secret) {
  if (!token) return null;
  try {
    return jwt.verify(token, secret, { algorithms: ['HS256'] }).sub;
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
