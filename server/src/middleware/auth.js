import { User } from '../models/User.js';
import { TOKEN_COOKIE, verifyToken } from '../utils/jwt.js';

// Protects a route: only requests with a valid JWT get through, and `req.user` is set.
// The token is read from the httpOnly cookie, or from an "Authorization: Bearer <token>" header.
export function requireAuth(jwtSecret) {
  return async (req, res, next) => {
    try {
      const header = req.get('authorization');
      const token = req.cookies?.[TOKEN_COOKIE] || (header?.startsWith('Bearer ') ? header.slice(7) : null);
      const userId = verifyToken(token, jwtSecret);
      if (!userId) return res.status(401).json({ error: 'Please log in' });

      // Load the user each time, so a deleted account loses access immediately.
      const user = await User.findById(userId);
      if (!user) return res.status(401).json({ error: 'Please log in' });

      req.user = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}
