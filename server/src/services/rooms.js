import mongoose from 'mongoose';
import { Room } from '../models/Room.js';
import { HttpError } from '../utils/httpError.js';

// Chat room logic, separate from the HTTP routes so it can be reused (e.g. by Socket.IO) and tested.
// Every function returns the room with its creator and members as { _id, username, isOnline };
// emails are never included.

const PUBLIC_USER_FIELDS = '_id username isOnline';

function populate(query) {
  return query.populate('createdBy', PUBLIC_USER_FIELDS).populate('members', PUBLIC_USER_FIELDS);
}

function checkId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Room not found');
}

export async function listRooms() {
  return populate(Room.find().sort({ createdAt: -1 }));
}

export async function getRoom(id) {
  checkId(id);
  const room = await populate(Room.findById(id));
  if (!room) throw new HttpError(404, 'Room not found');
  return room;
}

// The creator joins their new room automatically.
export async function createRoom(user, { name, description } = {}) {
  try {
    const room = await Room.create({ name, description, createdBy: user._id, members: [user._id] });
    return getRoom(room._id);
  } catch (error) {
    if (error.code === 11000) {
      throw new HttpError(409, 'A room with that name already exists', { name: 'A room with that name already exists' });
    }
    throw error;
  }
}

// $addToSet and $pull are atomic: joining twice keeps one entry, and two users
// joining at the same moment can't overwrite each other.
export async function joinRoom(id, user) {
  checkId(id);
  const room = await populate(Room.findByIdAndUpdate(id, { $addToSet: { members: user._id } }, { returnDocument: 'after' }));
  if (!room) throw new HttpError(404, 'Room not found');
  return room;
}

export async function leaveRoom(id, user) {
  checkId(id);
  const room = await populate(Room.findByIdAndUpdate(id, { $pull: { members: user._id } }, { returnDocument: 'after' }));
  if (!room) throw new HttpError(404, 'Room not found');
  return room;
}
