import http from 'node:http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Message } from '../src/models/Message.js';
import { User } from '../src/models/User.js';
import { createSocketServer } from '../src/socket.js';

export const testConfig = {
  clientOrigin: 'http://localhost:5173',
  jwtSecret: 'test-secret-that-is-long-enough-0123456789',
  isProduction: false,
};

// Starts the whole server against a real MongoDB running in memory (no setup needed).
export async function startTestServer() {
  const mongo = await MongoMemoryServer.create();
  await connectDB(mongo.getUri('linkup-test'));
  await Promise.all([User.init(), Message.init()]); // build the indexes (unique email/username)
  const server = http.createServer(createApp(testConfig));
  const io = createSocketServer(server, testConfig);
  await new Promise((resolve) => server.listen(0, resolve));
  return {
    baseUrl: `http://localhost:${server.address().port}`,
    async stop() {
      io.close();
      await disconnectDB();
      await mongo.stop();
    },
  };
}
