import bcrypt from 'bcrypt';
import { Router } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { signSocketToken, signToken, TOKEN_COOKIE, tokenCookieOptions } from '../utils/jwt.js';

const SALT_ROUNDS = 12;
// Compared against when the email doesn't exist, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

// POST /api/auth/register · POST /api/auth/login · POST /api/auth/logout · GET /api/auth/me · GET /api/auth/socket-token
export function authRoutes({ jwtSecret, isProduction }) {
  const router = Router();
  const cookieOptions = tokenCookieOptions(isProduction);
  const { maxAge: _maxAge, ...clearOptions } = cookieOptions;

  // Slows down password guessing: 20 attempts per 15 minutes per IP address and email.
  // (Counting per email too means people sharing an IP, e.g. behind a proxy, don't block each other.)
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)}:${String(req.body?.email ?? '').trim().toLowerCase()}`,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many attempts. Try again in a few minutes.' },
  });

  const logIn = (res, user, status) => {
    res.cookie(TOKEN_COOKIE, signToken(user._id, jwtSecret), cookieOptions);
    res.status(status).json({ user });
  };

  router.post('/register', limiter, async (req, res, next) => {
    try {
      const { username, email, password } = req.body ?? {};
      const fields = {};
      if (typeof password !== 'string' || password.length < 8) fields.password = 'Password must be at least 8 characters';
      else if (Buffer.byteLength(password) > 72) fields.password = 'Password is too long'; // bcrypt's limit
      if (typeof username !== 'string' || !username.trim()) fields.username = 'Username is required';
      if (typeof email !== 'string' || !email.trim()) fields.email = 'Email is required';
      if (Object.keys(fields).length) return res.status(400).json({ error: 'Please check the form', fields });

      const hash = await bcrypt.hash(password, SALT_ROUNDS);
      const user = await User.create({ username, email, password: hash });
      logIn(res, user, 201);
    } catch (error) {
      if (error instanceof mongoose.Error.ValidationError) {
        const fields = Object.fromEntries(Object.entries(error.errors).map(([key, e]) => [key, e.message]));
        return res.status(400).json({ error: 'Please check the form', fields });
      }
      if (error.code === 11000) {
        const field = Object.keys(error.keyPattern ?? {})[0] ?? 'email';
        return res.status(409).json({ error: `That ${field} is already taken`, fields: { [field]: `That ${field} is already taken` } });
      }
      next(error);
    }
  });

  router.post('/login', limiter, async (req, res, next) => {
    try {
      const { email, password } = req.body ?? {};
      if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
        return res.status(400).json({ error: 'Enter your email and password' });
      }
      const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
      const ok = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
      // Same message either way, so nobody can find out which emails are registered.
      if (!user || !ok) return res.status(401).json({ error: 'Invalid email or password' });
      logIn(res, user, 200);
    } catch (error) {
      next(error);
    }
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(TOKEN_COOKIE, clearOptions);
    res.json({ ok: true });
  });

  // Who am I? Used by the React app on load to restore the session. Protected by the middleware.
  router.get('/me', requireAuth(jwtSecret), (req, res) => {
    res.json({ user: req.user });
  });

  // A short-lived token for the Socket.IO connection (see signSocketToken).
  router.get('/socket-token', requireAuth(jwtSecret), (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ token: signSocketToken(req.user._id, jwtSecret) });
  });

  return router;
}
