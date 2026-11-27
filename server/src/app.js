import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { dbStatus } from './config/db.js';
import { authRoutes } from './routes/auth.js';
import { chatRoomRoutes } from './routes/chatRooms.js';

// Builds the Express app (routes and middleware) without starting it, so tests can use it too.
export function createApp(config) {
  const app = express();

  app.set('trust proxy', config.trustProxy ?? 1); // behind the host's proxy, so rate limiting sees the real IP
  app.use(helmet()); // security headers
  app.use(cors({ origin: config.clientOrigin, credentials: true })); // only our React app may call the API
  app.use(express.json({ limit: '100kb' })); // parse JSON request bodies
  app.use(cookieParser()); // read the login cookie

  app.get('/api/health', (_req, res) => {
    const database = dbStatus();
    res.status(database === 'connected' ? 200 : 503).json({ status: 'ok', database });
  });

  app.use('/api/auth', authRoutes(config));
  app.use('/api/rooms', chatRoomRoutes(config));

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  // Central error handler: one place that turns errors into JSON responses.
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    if (err instanceof mongoose.Error.ValidationError) {
      const fields = Object.fromEntries(Object.entries(err.errors).map(([key, e]) => [key, e.message]));
      return res.status(400).json({ error: 'Please check the form', fields });
    }
    if (err.status) return res.status(err.status).json({ error: err.message, fields: err.fields });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}
