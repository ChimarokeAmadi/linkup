import http from 'node:http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as connectClient } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Message } from '../src/models/Message.js';
import { Room } from '../src/models/Room.js';
import { User } from '../src/models/User.js';
import { createSocketServer } from '../src/socket.js';

export const testConfig = {
  clientOrigin: ['http://localhost:5173'],
  jwtSecret: 'test-secret-that-is-long-enough-0123456789',
  isProduction: false,
};

// Starts the whole server against a real MongoDB running in memory (no setup needed).
export async function startTestServer() {
  const mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri('linkup-test'));
  await Promise.all([User.init(), Message.init(), Room.init()]); // build the unique indexes
  const app = createApp(testConfig);
  const server = http.createServer(app);
  const io = createSocketServer(server, testConfig);
  app.set('io', io);
  await new Promise((resolve) => server.listen(0, resolve));
  const baseUrl = `http://localhost:${server.address().port}`;

  return {
    baseUrl,
    // Calls the API; pass a cookie to be logged in.
    request(path, { method = 'GET', body, cookie } = {}) {
      return fetch(`${baseUrl}${path}`, {
        method,
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    },
    // Registers a user and returns their login cookie.
    async register(username) {
      const res = await this.request('/api/auth/register', {
        method: 'POST',
        body: { username, email: `${username}@example.com`, password: 'password-1234' },
      });
      return res.headers.get('set-cookie').split(';')[0];
    },
    // Opens a Socket.IO connection (logged in if a cookie is given). Resolves once connected.
    connectSocket(cookie) {
      const socket = connectClient(baseUrl, { transports: ['websocket'], extraHeaders: cookie ? { Cookie: cookie } : {}, reconnection: false });
      return new Promise((resolve, reject) => {
        socket.on('connect', () => resolve(socket));
        socket.on('connect_error', (error) => {
          socket.close();
          reject(error);
        });
      });
    },
    async stop() {
      io.close();
      await disconnectDB();
      await mongo.stop();
    },
  };
}
