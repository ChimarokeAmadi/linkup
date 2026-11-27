import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { dbStatus } from './config/db.js';

// Builds the Express app (routes and middleware) without starting it, so tests can use it too.
export function createApp({ clientOrigin }) {
  const app = express();

  app.use(helmet()); // security headers
  app.use(cors({ origin: clientOrigin, credentials: true })); // only our React app may call the API
  app.use(express.json({ limit: '100kb' })); // parse JSON request bodies

  app.get('/api/health', (_req, res) => {
    const database = dbStatus();
    res.status(database === 'connected' ? 200 : 503).json({ status: 'ok', database });
  });

  // Routes for auth (phase 2) and rooms (phase 3) will be mounted here.

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  // Central error handler: one place that turns errors into JSON responses.
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Something went wrong' });
  });

  return app;
}
