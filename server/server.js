import http from 'node:http';
import { createApp } from './src/app.js';
import { config } from './src/config/env.js';
import { connectDB, disconnectDB } from './src/config/db.js';
import { createSocketServer } from './src/socket.js';

// Entry point: connect to MongoDB, then start Express and Socket.IO on one port.
try {
  await connectDB(config.mongodbUri);
} catch (error) {
  console.error(`Could not connect to MongoDB: ${error.message}`);
  process.exit(1);
}

const app = createApp(config);
const server = http.createServer(app);
const io = createSocketServer(server, config);

server.listen(config.port, () => {
  console.log(`Linkup server listening on http://localhost:${config.port}`);
});

// Close connections cleanly when the process is stopped (Ctrl+C or the host restarting it).
async function shutdown() {
  io.close();
  server.close();
  await disconnectDB();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
