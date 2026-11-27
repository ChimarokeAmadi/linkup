import mongoose from 'mongoose';
import { Message } from '../models/Message.js';
import { Room } from '../models/Room.js';
import { HttpError } from '../utils/httpError.js';

// Message logic, shared by the REST route (history) and Socket.IO (sending).
// Only members of a room can read or send its messages.

export const PAGE_SIZE = 50;

export async function assertMember(roomId, user) {
  if (!mongoose.isValidObjectId(roomId)) throw new HttpError(404, 'Room not found');
  const room = await Room.findById(roomId).select('members').lean();
  if (!room) throw new HttpError(404, 'Room not found');
  if (!room.members.some((id) => id.equals(user._id))) throw new HttpError(403, 'Join the room to see and send messages');
}

// The newest messages (oldest first, ready to display). `before` loads the page before a date.
export async function listMessages(roomId, user, { before } = {}) {
  await assertMember(roomId, user);
  const filter = { room: roomId };
  if (before) {
    const date = new Date(before);
    if (Number.isNaN(date.getTime())) throw new HttpError(400, 'Invalid date');
    filter.createdAt = { $lt: date };
  }
  const newestFirst = await Message.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(PAGE_SIZE + 1) // one extra tells us whether there are older messages
    .populate('sender', '_id username');
  const hasMore = newestFirst.length > PAGE_SIZE;
  return { messages: newestFirst.slice(0, PAGE_SIZE).reverse(), hasMore };
}

export async function sendMessage(roomId, user, text) {
  if (typeof text !== 'string' || !text.trim()) throw new HttpError(400, 'Message text is required');
  await assertMember(roomId, user);
  const message = await Message.create({ room: roomId, sender: user._id, text });
  return message.populate('sender', '_id username');
}
