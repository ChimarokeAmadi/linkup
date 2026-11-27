import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { listMessages } from '../services/messages.js';
import { createRoom, getRoom, joinRoom, leaveRoom, listRooms } from '../services/rooms.js';
import { chatChannel, userChannel } from '../socket.js';

// GET  /api/rooms             list all rooms
// POST /api/rooms             create a room { name, description }
// GET  /api/rooms/:id         one room with its members
// POST /api/rooms/:id/join    join a room
// POST /api/rooms/:id/leave   leave a room
// GET  /api/rooms/:id/messages?before=<date>   message history, 50 at a time (members only)
// All routes need a logged-in user. Express 5 passes errors from async handlers to the error handler.
export function chatRoomRoutes({ jwtSecret }) {
  const router = Router();
  router.use(requireAuth(jwtSecret));

  // Tell every connected client that a room changed, so room lists and member lists update live.
  const broadcast = (req, room) => req.app.get('io')?.emit('room:updated', room);

  router.get('/', async (_req, res) => {
    res.json({ rooms: await listRooms() });
  });

  router.post('/', async (req, res) => {
    const room = await createRoom(req.user, req.body);
    broadcast(req, room);
    res.status(201).json({ room });
  });

  router.get('/:id', async (req, res) => {
    res.json({ room: await getRoom(req.params.id) });
  });

  router.post('/:id/join', async (req, res) => {
    const room = await joinRoom(req.params.id, req.user);
    broadcast(req, room);
    res.json({ room });
  });

  router.post('/:id/leave', async (req, res) => {
    const room = await leaveRoom(req.params.id, req.user);
    // Stop this user's open tabs from receiving the room's messages.
    req.app.get('io')?.in(userChannel(req.user._id)).socketsLeave(chatChannel(room._id));
    broadcast(req, room);
    res.json({ room });
  });

  router.get('/:id/messages', async (req, res) => {
    res.json(await listMessages(req.params.id, req.user, { before: req.query.before }));
  });

  return router;
}
