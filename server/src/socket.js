import { Server } from 'socket.io';
import { User } from './models/User.js';
import { TOKEN_COOKIE, verifyToken } from './utils/jwt.js';

function readCookie(header, name) {
  for (const part of (header ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

// Attaches Socket.IO to the same HTTP server as Express, so the API and the
// real-time connection share one port.
export function createSocketServer(httpServer, { clientOrigin, jwtSecret }) {
  const io = new Server(httpServer, {
    cors: { origin: clientOrigin, credentials: true },
  });

  // Only logged-in users can connect: the same JWT cookie as the API is checked here.
  io.use(async (socket, next) => {
    try {
      const userId = verifyToken(readCookie(socket.handshake.headers.cookie, TOKEN_COOKIE), jwtSecret);
      const user = userId && (await User.findById(userId));
      if (!user) return next(new Error('Unauthorized'));
      socket.data.user = user;
      next();
    } catch (error) {
      next(error);
    }
  });

  io.on('connection', (socket) => {
    const { username } = socket.data.user;
    console.log(`Socket connected: ${username} (${socket.id})`);
    socket.on('disconnect', (reason) => console.log(`Socket disconnected: ${username} (${reason})`));
  });

  return io;
}
