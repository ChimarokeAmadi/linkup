import mongoose from 'mongoose';
import { Server } from 'socket.io';
import { User } from './models/User.js';
import { assertMember, sendMessage } from './services/messages.js';
import { TOKEN_COOKIE, verifyToken } from './utils/jwt.js';

function readCookie(header, name) {
  for (const part of (header ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

// Socket.IO "rooms" used by the server (not the same thing as chat rooms):
//   room:<chatRoomId>  sockets currently viewing that chat room; messages are sent here
//   user:<userId>      every open tab of one user
export const chatChannel = (roomId) => `room:${roomId}`;
export const userChannel = (userId) => `user:${userId}`;

const MAX_MESSAGES = 10; // per socket…
const PER_MS = 5000; // …every 5 seconds

// Attaches Socket.IO to the same HTTP server as Express, so the API and the
// real-time connection share one port.
//
// Events from the client (each answers through an acknowledgement callback):
//   room:enter   { roomId }        start receiving a room's messages (members only)
//   room:exit    { roomId }        stop receiving them
//   message:send { roomId, text }  save a message and send it to everyone in the room
//   typing       { roomId }        tell the others in the room that this user is typing
// Events to the client:
//   message:new  the saved message, with the sender's username and a timestamp
//   typing       { roomId, user }
//   room:updated (from the REST routes) a room and its members changed
export function createSocketServer(httpServer, { clientOrigin, jwtSecret }) {
  const io = new Server(httpServer, {
    cors: { origin: clientOrigin, credentials: true },
  });

  // Only logged-in users can connect: either a socket token from GET /api/auth/socket-token
  // (production, where the socket server is on another domain) or the login cookie (same domain).
  io.use(async (socket, next) => {
    try {
      const socketToken = socket.handshake.auth?.token;
      const userId = socketToken
        ? verifyToken(socketToken, jwtSecret, 'socket')
        : verifyToken(readCookie(socket.handshake.headers.cookie, TOKEN_COOKIE), jwtSecret);
      const user = userId && (await User.findById(userId));
      if (!user) return next(new Error('Unauthorized'));
      socket.data.user = user;
      next();
    } catch (error) {
      next(error);
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(userChannel(user._id));
    const sent = []; // timestamps of recent messages, for the rate limit

    // Wraps a handler: always answers the callback with { ok: true, ... } or { error }.
    const handle = (fn) => async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        reply({ ok: true, ...(await fn(payload ?? {})) });
      } catch (error) {
        if (error instanceof mongoose.Error.ValidationError) return reply({ error: Object.values(error.errors)[0].message });
        if (error.status) return reply({ error: error.message });
        console.error(error);
        reply({ error: 'Something went wrong' });
      }
    };

    socket.on(
      'room:enter',
      handle(async ({ roomId }) => {
        await assertMember(roomId, user);
        socket.join(chatChannel(roomId));
      }),
    );

    socket.on(
      'room:exit',
      handle(async ({ roomId }) => {
        socket.leave(chatChannel(roomId));
      }),
    );

    socket.on(
      'message:send',
      handle(async ({ roomId, text }) => {
        const now = Date.now();
        while (sent.length && now - sent[0] > PER_MS) sent.shift();
        if (sent.length >= MAX_MESSAGES) throw Object.assign(new Error('You are sending messages too fast'), { status: 429 });
        sent.push(now);

        const message = await sendMessage(roomId, user, text);
        io.to(chatChannel(roomId)).emit('message:new', message.toJSON());
        return { message: message.toJSON() };
      }),
    );

    // Typing indicator: not saved anywhere, only passed on to the others viewing the room.
    socket.on('typing', ({ roomId } = {}) => {
      if (typeof roomId === 'string' && socket.rooms.has(chatChannel(roomId))) {
        socket.to(chatChannel(roomId)).emit('typing', { roomId, user: { _id: user._id, username: user.username } });
      }
    });
  });

  return io;
}
