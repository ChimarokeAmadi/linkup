import { Server } from 'socket.io';

// Attaches Socket.IO to the same HTTP server as Express, so the API and the
// real-time connection share one port. Chat events are added in later phases.
export function createSocketServer(httpServer, { clientOrigin }) {
  const io = new Server(httpServer, {
    cors: { origin: clientOrigin, credentials: true },
  });

  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);
    socket.on('disconnect', (reason) => console.log(`Socket disconnected: ${socket.id} (${reason})`));
  });

  return io;
}
